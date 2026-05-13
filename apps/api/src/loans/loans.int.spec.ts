/* eslint-disable @typescript-eslint/no-unsafe-member-access */
/* eslint-disable @typescript-eslint/no-unsafe-argument */
import * as dotenv from 'dotenv';
dotenv.config({ path: `${__dirname}/../../.env.test` });

import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import request from 'supertest';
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
    where: { nameEn: '__test_loans__' },
    create: { nameKk: '__loans__', nameRu: '__loans__', nameEn: '__test_loans__' },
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

  // already exists — login
  const login = await request(app.getHttpServer())
    .post('/api/auth/login')
    .send({ email, password })
    .expect(200);
  const user = await prisma.user.findUnique({ where: { email } });
  return { id: user!.id, token: login.body.accessToken as string };
}

async function createBook(
  categoryId: string,
  isbn: string,
  totalCopies: number,
  availableCopies?: number,
) {
  return prisma.book.upsert({
    where: { isbn },
    create: {
      isbn,
      title: `Test Book ${isbn}`,
      authors: ['Test Author'],
      language: 'en',
      categoryId,
      totalCopies,
      availableCopies: availableCopies ?? totalCopies,
    },
    update: {},
  });
}

async function checkout(adminToken: string, userId: string, bookId: string) {
  return request(app.getHttpServer())
    .post('/api/loans')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ userId, bookId });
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

// ─── 1. Concurrent last-copy checkout ─────────────────────────────────────────

describe('Concurrent last-copy checkout', () => {
  let bookId: string;
  let userAId: string;
  let userBId: string;

  beforeAll(async () => {
    const cat = await seedCategory();
    const book = await createBook(cat.id, '9780000000201', 1);
    bookId = book.id;
    const a = await registerStudent('loans_concurrent_a@test.com');
    const b = await registerStudent('loans_concurrent_b@test.com');
    userAId = a.id;
    userBId = b.id;
  });

  afterAll(async () => {
    await prisma.loan.deleteMany({ where: { bookId } });
    await prisma.book.deleteMany({ where: { isbn: '9780000000201' } });
    await prisma.user.deleteMany({
      where: { email: { in: ['loans_concurrent_a@test.com', 'loans_concurrent_b@test.com'] } },
    });
  });

  it('one resolves 201, one gets 409, availableCopies stays at 0', async () => {
    const adminToken = await getAdminToken();

    const [res1, res2] = await Promise.all([
      checkout(adminToken, userAId, bookId),
      checkout(adminToken, userBId, bookId),
    ]);

    const statuses = [res1.status, res2.status].sort();
    expect(statuses).toEqual([201, 409]);

    const book = await prisma.book.findUnique({ where: { id: bookId } });
    expect(book!.availableCopies).toBe(0);
  });
});

// ─── 2. max_books_per_user limit ──────────────────────────────────────────────

describe('max_books_per_user limit', () => {
  let bookAId: string;
  let bookBId: string;
  let userId: string;

  beforeAll(async () => {
    const cat = await seedCategory();
    const bookA = await createBook(cat.id, '9780000000202', 2);
    const bookB = await createBook(cat.id, '9780000000203', 2);
    bookAId = bookA.id;
    bookBId = bookB.id;
    const u = await registerStudent('loans_maxbooks@test.com');
    userId = u.id;

    // Set limit to 1 for this test
    await prisma.setting.upsert({
      where: { key: 'max_books_per_user' },
      create: { key: 'max_books_per_user', value: 1 },
      update: { value: 1 },
    });
  });

  afterAll(async () => {
    await prisma.setting.deleteMany({ where: { key: 'max_books_per_user' } });
    await prisma.loan.deleteMany({ where: { bookId: { in: [bookAId, bookBId] } } });
    await prisma.book.deleteMany({ where: { isbn: { in: ['9780000000202', '9780000000203'] } } });
    await prisma.user.deleteMany({ where: { email: 'loans_maxbooks@test.com' } });
  });

  it('returns 201 on first checkout, 409 on second when limit=1', async () => {
    const adminToken = await getAdminToken();

    const first = await checkout(adminToken, userId, bookAId);
    expect(first.status).toBe(201);

    const second = await checkout(adminToken, userId, bookBId);
    expect(second.status).toBe(409);
  });
});

// ─── 3. Return restores copies and promotes PENDING reservation ────────────────

describe('Return restores availableCopies and promotes oldest PENDING reservation', () => {
  let bookId: string;
  let loanId: string;
  let reservationId: string;

  beforeAll(async () => {
    const cat = await seedCategory();
    const book = await createBook(cat.id, '9780000000204', 1);
    bookId = book.id;

    const borrower = await registerStudent('loans_borrower@test.com');
    const reserver = await registerStudent('loans_reserver@test.com');

    const adminToken = await getAdminToken();
    const loanRes = await checkout(adminToken, borrower.id, bookId);
    expect(loanRes.status).toBe(201);
    loanId = loanRes.body.id as string;

    // Book is now unavailable — reserver creates a reservation
    const resRes = await request(app.getHttpServer())
      .post('/api/reservations')
      .set('Authorization', `Bearer ${reserver.token}`)
      .send({ bookId })
      .expect(201);
    reservationId = resRes.body.id as string;
  });

  afterAll(async () => {
    await prisma.reservation.deleteMany({ where: { bookId } });
    await prisma.loan.deleteMany({ where: { bookId } });
    await prisma.book.deleteMany({ where: { isbn: '9780000000204' } });
    await prisma.user.deleteMany({
      where: { email: { in: ['loans_borrower@test.com', 'loans_reserver@test.com'] } },
    });
  });

  it('increments availableCopies and sets reservation to READY with readyAt', async () => {
    const adminToken = await getAdminToken();

    await request(app.getHttpServer())
      .patch(`/api/loans/${loanId}/return`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    const book = await prisma.book.findUnique({ where: { id: bookId } });
    expect(book!.availableCopies).toBe(1);

    const reservation = await prisma.reservation.findUnique({ where: { id: reservationId } });
    expect(reservation!.status).toBe('READY');
    expect(reservation!.readyAt).not.toBeNull();
  });
});

// ─── 4. Renewal blocked by reservation queue ──────────────────────────────────

describe('Renewal blocked by pending reservation', () => {
  let loanId: string;
  let bookId: string;
  let borrowerToken: string;

  beforeAll(async () => {
    const cat = await seedCategory();
    const book = await createBook(cat.id, '9780000000205', 1);
    bookId = book.id;

    const borrower = await registerStudent('loans_renew_res_borrower@test.com');
    const waiter = await registerStudent('loans_renew_res_waiter@test.com');
    borrowerToken = borrower.token;

    const adminToken = await getAdminToken();
    const loanRes = await checkout(adminToken, borrower.id, bookId);
    expect(loanRes.status).toBe(201);
    loanId = loanRes.body.id as string;

    // Another user queues up
    await request(app.getHttpServer())
      .post('/api/reservations')
      .set('Authorization', `Bearer ${waiter.token}`)
      .send({ bookId })
      .expect(201);
  });

  afterAll(async () => {
    await prisma.reservation.deleteMany({ where: { bookId } });
    await prisma.loan.deleteMany({ where: { bookId } });
    await prisma.book.deleteMany({ where: { isbn: '9780000000205' } });
    await prisma.user.deleteMany({
      where: {
        email: { in: ['loans_renew_res_borrower@test.com', 'loans_renew_res_waiter@test.com'] },
      },
    });
  });

  it('returns 409 when a reservation is pending for the book', async () => {
    const res = await request(app.getHttpServer())
      .patch(`/api/loans/${loanId}/renew`)
      .set('Authorization', `Bearer ${borrowerToken}`)
      .expect(409);

    expect(res.body.message).toMatch(/waiting/i);
  });
});

// ─── 5. Renewal blocked by max_renewals ────────────────────────────────────────

describe('Renewal blocked by max_renewals', () => {
  let loanId: string;
  let bookId: string;
  let borrowerToken: string;

  beforeAll(async () => {
    const cat = await seedCategory();
    const book = await createBook(cat.id, '9780000000206', 1);
    bookId = book.id;

    const borrower = await registerStudent('loans_renew_max@test.com');
    borrowerToken = borrower.token;

    // Ensure max_renewals = 1 (the service default; set explicitly for clarity)
    await prisma.setting.upsert({
      where: { key: 'max_renewals' },
      create: { key: 'max_renewals', value: 1 },
      update: { value: 1 },
    });

    const adminToken = await getAdminToken();
    const loanRes = await checkout(adminToken, borrower.id, bookId);
    expect(loanRes.status).toBe(201);
    loanId = loanRes.body.id as string;
  });

  afterAll(async () => {
    await prisma.setting.deleteMany({ where: { key: 'max_renewals' } });
    await prisma.loan.deleteMany({ where: { bookId } });
    await prisma.book.deleteMany({ where: { isbn: '9780000000206' } });
    await prisma.user.deleteMany({ where: { email: 'loans_renew_max@test.com' } });
  });

  it('first renewal succeeds (200) then second is blocked (409)', async () => {
    // First renewal — should succeed
    await request(app.getHttpServer())
      .patch(`/api/loans/${loanId}/renew`)
      .set('Authorization', `Bearer ${borrowerToken}`)
      .expect(200);

    // Second renewal — should fail (renewedCount 1 >= max_renewals 1)
    const res = await request(app.getHttpServer())
      .patch(`/api/loans/${loanId}/renew`)
      .set('Authorization', `Bearer ${borrowerToken}`)
      .expect(409);

    expect(res.body.message).toMatch(/renewal/i);
  });
});
