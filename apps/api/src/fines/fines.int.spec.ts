/* eslint-disable @typescript-eslint/no-unsafe-member-access */
/* eslint-disable @typescript-eslint/no-unsafe-argument */
import * as dotenv from 'dotenv';
dotenv.config({ path: `${__dirname}/../../.env.test` });

import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { LoanStatus, FineStatus } from '@prisma/client';
import { AppModule } from '../app.module';
import { PrismaService } from '../prisma/prisma.service';

// ── Globals ────────────────────────────────────────────────────────────────────

let app: INestApplication;
let prisma: PrismaService;

const adminCreds = { email: 'admin@slms.local', password: 'Admin1234!' };

// ── Helpers ────────────────────────────────────────────────────────────────────

async function getAdminToken(): Promise<string> {
  const res = await request(app.getHttpServer())
    .post('/api/auth/login')
    .send(adminCreds)
    .expect(200);
  return res.body.accessToken as string;
}

async function seedCategory() {
  return prisma.category.upsert({
    where: { nameEn: '__test_fines__' },
    create: { nameKk: '__fines__', nameRu: '__fines__', nameEn: '__test_fines__' },
    update: {},
  });
}

async function registerStudent(
  email: string,
  password = 'Student12!',
): Promise<{ id: string; token: string }> {
  const reg = await request(app.getHttpServer())
    .post('/api/auth/register')
    .send({ email, password, fullName: email.split('@')[0] });

  if (reg.status === 201) {
    const user = await prisma.user.findUnique({ where: { email } });
    return { id: user!.id, token: reg.body.accessToken as string };
  }

  const login = await request(app.getHttpServer())
    .post('/api/auth/login')
    .send({ email, password })
    .expect(200);
  const user = await prisma.user.findUnique({ where: { email } });
  return { id: user!.id, token: login.body.accessToken as string };
}

async function createOverdueLoan(userId: string, categoryId: string, isbn: string) {
  const book = await prisma.book.upsert({
    where: { isbn },
    create: {
      isbn,
      title: `Fines Test Book ${isbn}`,
      authors: ['Test Author'],
      language: 'en',
      categoryId,
      totalCopies: 1,
      availableCopies: 0,
    },
    update: {},
  });

  return prisma.loan.create({
    data: {
      userId,
      bookId: book.id,
      checkedOutAt: new Date(Date.now() - 10 * 86400_000), // 10 days ago
      dueAt: new Date(Date.now() - 3 * 86400_000), // 3 days overdue
      status: LoanStatus.OVERDUE,
    },
  });
}

async function runDailyJob(adminToken: string) {
  return request(app.getHttpServer())
    .post('/api/admin/jobs/loans-daily/run')
    .set('Authorization', `Bearer ${adminToken}`)
    .expect(200);
}

// ── Setup / teardown ───────────────────────────────────────────────────────────

beforeAll(async () => {
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();

  app = moduleRef.createNestApplication();
  app.setGlobalPrefix('api');
  app.use(cookieParser());
  app.useGlobalPipes(
    new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }),
  );
  await app.init();

  prisma = app.get(PrismaService);

  await request(app.getHttpServer())
    .post('/api/auth/register')
    .send({ ...adminCreds, fullName: 'Admin' })
    .then(() => {
      /* ok if 409 */
    });

  await prisma.user.updateMany({
    where: { email: adminCreds.email },
    data: { role: 'ADMIN' },
  });
});

afterAll(async () => {
  await app.close();
});

// ─── 1. Daily job: creates fine on first run, updates on second (no duplicate) ─

describe('Daily job upserts fines', () => {
  let loanId: string;
  let userId: string;

  beforeAll(async () => {
    const cat = await seedCategory();
    const u = await registerStudent('fines_upsert@test.com');
    userId = u.id;
    const loan = await createOverdueLoan(userId, cat.id, '9780000000401');
    loanId = loan.id;
  });

  afterAll(async () => {
    await prisma.fine.deleteMany({ where: { loanId } });
    await prisma.loan.deleteMany({ where: { id: loanId } });
    await prisma.book.deleteMany({ where: { isbn: '9780000000401' } });
    await prisma.user.deleteMany({ where: { email: 'fines_upsert@test.com' } });
  });

  it('first run creates one PENDING fine; second run updates it — no duplicate row', async () => {
    const adminToken = await getAdminToken();

    await runDailyJob(adminToken);

    const after1 = await prisma.fine.findMany({ where: { loanId } });
    expect(after1).toHaveLength(1);
    expect(after1[0].status).toBe(FineStatus.PENDING);
    const amountAfter1 = after1[0].amount;

    await runDailyJob(adminToken);

    const after2 = await prisma.fine.findMany({ where: { loanId } });
    expect(after2).toHaveLength(1);
    expect(after2[0].id).toBe(after1[0].id); // same row
    // amount may be same (same overdue days within the second) — just verify no new row
    expect(after2[0].amount).toBeGreaterThanOrEqual(amountAfter1);
  });
});

// ─── 2. Daily job leaves PAID fines untouched ─────────────────────────────────

describe('Daily job leaves PAID fines untouched', () => {
  let loanId: string;
  let fineId: string;
  let userId: string;

  beforeAll(async () => {
    const cat = await seedCategory();
    const u = await registerStudent('fines_paid@test.com');
    userId = u.id;
    const loan = await createOverdueLoan(userId, cat.id, '9780000000402');
    loanId = loan.id;

    // Manually create a PAID fine for this loan
    const fine = await prisma.fine.create({
      data: {
        loanId,
        userId,
        amount: 150,
        currency: 'KZT',
        status: FineStatus.PAID,
        paidAt: new Date(),
      },
    });
    fineId = fine.id;
  });

  afterAll(async () => {
    await prisma.fine.deleteMany({ where: { loanId } });
    await prisma.loan.deleteMany({ where: { id: loanId } });
    await prisma.book.deleteMany({ where: { isbn: '9780000000402' } });
    await prisma.user.deleteMany({ where: { email: 'fines_paid@test.com' } });
  });

  it('PAID fine status remains PAID after daily job runs', async () => {
    const adminToken = await getAdminToken();
    await runDailyJob(adminToken);

    const fine = await prisma.fine.findUnique({ where: { id: fineId } });
    expect(fine!.status).toBe(FineStatus.PAID);
  });
});

// ─── 3. Daily job leaves WAIVED fines untouched ───────────────────────────────

describe('Daily job leaves WAIVED fines untouched', () => {
  let loanId: string;
  let fineId: string;
  let userId: string;

  beforeAll(async () => {
    const cat = await seedCategory();
    const u = await registerStudent('fines_waived@test.com');
    userId = u.id;
    const loan = await createOverdueLoan(userId, cat.id, '9780000000403');
    loanId = loan.id;

    const fine = await prisma.fine.create({
      data: {
        loanId,
        userId,
        amount: 200,
        currency: 'KZT',
        status: FineStatus.WAIVED,
      },
    });
    fineId = fine.id;
  });

  afterAll(async () => {
    await prisma.fine.deleteMany({ where: { loanId } });
    await prisma.loan.deleteMany({ where: { id: loanId } });
    await prisma.book.deleteMany({ where: { isbn: '9780000000403' } });
    await prisma.user.deleteMany({ where: { email: 'fines_waived@test.com' } });
  });

  it('WAIVED fine status remains WAIVED after daily job runs', async () => {
    const adminToken = await getAdminToken();
    await runDailyJob(adminToken);

    const fine = await prisma.fine.findUnique({ where: { id: fineId } });
    expect(fine!.status).toBe(FineStatus.WAIVED);
  });
});

// ─── 4. PATCH /api/fines/:id/waive — role enforcement ────────────────────────

describe('PATCH /api/fines/:id/waive — LIBRARIAN → 403, ADMIN → 200', () => {
  let fineId: string;
  let librarianToken: string;
  let adminToken: string;
  let userId: string;
  let loanId: string;

  beforeAll(async () => {
    const cat = await seedCategory();
    const u = await registerStudent('fines_waive_owner@test.com');
    userId = u.id;
    const loan = await createOverdueLoan(userId, cat.id, '9780000000404');
    loanId = loan.id;

    // Create a PENDING fine to waive
    const fine = await prisma.fine.create({
      data: { loanId, userId, amount: 100, currency: 'KZT', status: FineStatus.PENDING },
    });
    fineId = fine.id;

    // Register a librarian
    const lib = await registerStudent('fines_librarian@test.com');
    await prisma.user.update({ where: { id: lib.id }, data: { role: 'LIBRARIAN' } });
    // Re-login to get a token with the updated role
    const loginRes = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: 'fines_librarian@test.com', password: 'Student12!' })
      .expect(200);
    librarianToken = loginRes.body.accessToken as string;

    adminToken = await getAdminToken();
  });

  afterAll(async () => {
    await prisma.fine.deleteMany({ where: { loanId } });
    await prisma.loan.deleteMany({ where: { id: loanId } });
    await prisma.book.deleteMany({ where: { isbn: '9780000000404' } });
    await prisma.user.deleteMany({
      where: { email: { in: ['fines_waive_owner@test.com', 'fines_librarian@test.com'] } },
    });
  });

  it('LIBRARIAN gets 403', async () => {
    await request(app.getHttpServer())
      .patch(`/api/fines/${fineId}/waive`)
      .set('Authorization', `Bearer ${librarianToken}`)
      .send({ reason: 'goodwill' })
      .expect(403);
  });

  it('ADMIN gets 200 and fine is WAIVED', async () => {
    const res = await request(app.getHttpServer())
      .patch(`/api/fines/${fineId}/waive`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ reason: 'goodwill' })
      .expect(200);

    expect(res.body.status).toBe(FineStatus.WAIVED);
  });
});
