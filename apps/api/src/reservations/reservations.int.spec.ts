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
    where: { nameEn: '__test_reservations__' },
    create: {
      nameKk: '__reservations__',
      nameRu: '__reservations__',
      nameEn: '__test_reservations__',
    },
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

async function createBook(
  categoryId: string,
  isbn: string,
  availableCopies: number,
  totalCopies?: number,
) {
  return prisma.book.upsert({
    where: { isbn },
    create: {
      isbn,
      title: `Reservation Test Book ${isbn}`,
      authors: ['Test Author'],
      language: 'en',
      categoryId,
      totalCopies: totalCopies ?? availableCopies,
      availableCopies,
    },
    update: {},
  });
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

// ─── 1. Reserve when copies available → 400 ───────────────────────────────────

describe('POST /api/reservations — book available', () => {
  let bookId: string;
  let userToken: string;

  beforeAll(async () => {
    const cat = await seedCategory();
    const book = await createBook(cat.id, '9780000000301', 2);
    bookId = book.id;
    const u = await registerStudent('res_available@test.com');
    userToken = u.token;
  });

  afterAll(async () => {
    await prisma.reservation.deleteMany({ where: { bookId } });
    await prisma.book.deleteMany({ where: { isbn: '9780000000301' } });
    await prisma.user.deleteMany({ where: { email: 'res_available@test.com' } });
  });

  it('returns 400 when book has available copies', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/reservations')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ bookId })
      .expect(400);

    expect(res.body.message).toMatch(/available/i);
  });
});

// ─── 2. Reserve when copies = 0 → 201 ─────────────────────────────────────────

describe('POST /api/reservations — book unavailable', () => {
  let bookId: string;
  let userToken: string;

  beforeAll(async () => {
    const cat = await seedCategory();
    const book = await createBook(cat.id, '9780000000302', 0, 1);
    bookId = book.id;
    const u = await registerStudent('res_unavailable@test.com');
    userToken = u.token;
  });

  afterAll(async () => {
    await prisma.reservation.deleteMany({ where: { bookId } });
    await prisma.book.deleteMany({ where: { isbn: '9780000000302' } });
    await prisma.user.deleteMany({ where: { email: 'res_unavailable@test.com' } });
  });

  it('returns 201 with position=1 when book has 0 copies', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/reservations')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ bookId })
      .expect(201);

    expect(res.body.status).toBe('PENDING');
    expect(res.body.position).toBe(1);
  });
});

// ─── 3. Duplicate PENDING reservation — idempotency ───────────────────────────

describe('POST /api/reservations — duplicate idempotency', () => {
  let bookId: string;
  let userToken: string;

  beforeAll(async () => {
    const cat = await seedCategory();
    const book = await createBook(cat.id, '9780000000303', 0, 1);
    bookId = book.id;
    const u = await registerStudent('res_idempotent@test.com');
    userToken = u.token;
  });

  afterAll(async () => {
    await prisma.reservation.deleteMany({ where: { bookId } });
    await prisma.book.deleteMany({ where: { isbn: '9780000000303' } });
    await prisma.user.deleteMany({ where: { email: 'res_idempotent@test.com' } });
  });

  it('returns existing reservation on second call — no duplicate row created', async () => {
    const first = await request(app.getHttpServer())
      .post('/api/reservations')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ bookId })
      .expect(201);

    const second = await request(app.getHttpServer())
      .post('/api/reservations')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ bookId });

    // Same reservation ID returned
    expect(second.body.id).toBe(first.body.id as string);

    // Only one row in DB
    const count = await prisma.reservation.count({
      where: { bookId, userId: first.body.userId as string, status: 'PENDING' },
    });
    expect(count).toBe(1);
  });
});

// ─── 4. Position computed correctly after a cancellation ──────────────────────

describe('Reservation queue position after cancel', () => {
  let bookId: string;
  let userAToken: string;
  let userBToken: string;
  let userCToken: string;
  let reservationCId: string;

  beforeAll(async () => {
    const cat = await seedCategory();
    const book = await createBook(cat.id, '9780000000304', 0, 1);
    bookId = book.id;

    const a = await registerStudent('res_pos_a@test.com');
    const b = await registerStudent('res_pos_b@test.com');
    const c = await registerStudent('res_pos_c@test.com');
    userAToken = a.token;
    userBToken = b.token;
    userCToken = c.token;
  });

  afterAll(async () => {
    await prisma.reservation.deleteMany({ where: { bookId } });
    await prisma.book.deleteMany({ where: { isbn: '9780000000304' } });
    await prisma.user.deleteMany({
      where: { email: { in: ['res_pos_a@test.com', 'res_pos_b@test.com', 'res_pos_c@test.com'] } },
    });
  });

  it("user C's position drops from 3 to 2 after user B cancels", async () => {
    // A, B, C each reserve in order
    await request(app.getHttpServer())
      .post('/api/reservations')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ bookId })
      .expect(201);

    const resB = await request(app.getHttpServer())
      .post('/api/reservations')
      .set('Authorization', `Bearer ${userBToken}`)
      .send({ bookId })
      .expect(201);

    const resC = await request(app.getHttpServer())
      .post('/api/reservations')
      .set('Authorization', `Bearer ${userCToken}`)
      .send({ bookId })
      .expect(201);

    reservationCId = resC.body.id as string;

    // Verify C starts at position 3
    expect(resC.body.position).toBe(3);

    // B cancels
    await request(app.getHttpServer())
      .delete(`/api/reservations/${resB.body.id as string}`)
      .set('Authorization', `Bearer ${userBToken}`)
      .expect(200);

    // Check C's position via GET /api/reservations/me
    const mine = await request(app.getHttpServer())
      .get('/api/reservations/me')
      .set('Authorization', `Bearer ${userCToken}`)
      .expect(200);

    const data = mine.body.data as Array<{ id: string; position: number }>;
    const cEntry = data.find((r) => r.id === reservationCId);
    expect(cEntry!.position).toBe(2);
  });
});

// ─── 5. READY reservation expires via daily job ───────────────────────────────

describe('READY reservation expiry — daily job promotes next PENDING', () => {
  let bookId: string;
  let reservationAId: string;
  let reservationBId: string;

  beforeAll(async () => {
    const cat = await seedCategory();
    const book = await createBook(cat.id, '9780000000305', 0, 1);
    bookId = book.id;

    const userA = await registerStudent('res_expire_a@test.com');
    const userB = await registerStudent('res_expire_b@test.com');

    // A has a READY reservation whose TTL has already passed
    const resA = await prisma.reservation.create({
      data: {
        userId: userA.id,
        bookId,
        status: 'READY',
        readyAt: new Date(Date.now() - 72 * 3600_000), // 72h ago — past any TTL
      },
    });
    reservationAId = resA.id;

    // B is next in line (PENDING)
    const resB = await prisma.reservation.create({
      data: {
        userId: userB.id,
        bookId,
        status: 'PENDING',
      },
    });
    reservationBId = resB.id;

    // Ensure TTL is 48h so A's reservation is expired
    await prisma.setting.upsert({
      where: { key: 'reservation_ready_ttl_hours' },
      create: { key: 'reservation_ready_ttl_hours', value: 48 },
      update: { value: 48 },
    });
  });

  afterAll(async () => {
    await prisma.setting.deleteMany({ where: { key: 'reservation_ready_ttl_hours' } });
    await prisma.reservation.deleteMany({ where: { bookId } });
    await prisma.book.deleteMany({ where: { isbn: '9780000000305' } });
    await prisma.user.deleteMany({
      where: { email: { in: ['res_expire_a@test.com', 'res_expire_b@test.com'] } },
    });
  });

  it('sets A to EXPIRED and promotes B to READY', async () => {
    const adminToken = await getAdminToken();

    await request(app.getHttpServer())
      .post('/api/admin/jobs/loans-daily/run')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    const resA = await prisma.reservation.findUnique({ where: { id: reservationAId } });
    expect(resA!.status).toBe('EXPIRED');

    const resB = await prisma.reservation.findUnique({ where: { id: reservationBId } });
    expect(resB!.status).toBe('READY');
    expect(resB!.readyAt).not.toBeNull();
  });
});
