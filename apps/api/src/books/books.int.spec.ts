/* eslint-disable @typescript-eslint/no-unsafe-assignment */
/* eslint-disable @typescript-eslint/no-unsafe-member-access */
/* eslint-disable @typescript-eslint/no-unsafe-argument */
/* eslint-disable @typescript-eslint/no-unsafe-call */
/**
 * Integration tests for Catalog API (Books + Categories).
 * Runs against slms_test PostgreSQL database — requires Docker to be up.
 * Run with: pnpm test:int
 */
import * as dotenv from 'dotenv';
dotenv.config({ path: `${__dirname}/../../.env.test` });

import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { AppModule } from '../app.module';
import { PrismaService } from '../prisma/prisma.service';

// ─── Helpers ──────────────────────────────────────────────────────────────────

let app: INestApplication;
let prisma: PrismaService;

const adminCreds = { email: 'admin@slms.local', password: 'Admin1234!' };

async function getAdminToken(): Promise<string> {
  const res = await request(app.getHttpServer())
    .post('/api/auth/login')
    .send(adminCreds)
    .expect(200);
  return res.body.accessToken as string;
}

async function seedCategory() {
  return prisma.category.upsert({
    where: { nameEn: '__test_category__' },
    create: { nameKk: '__тест__', nameRu: '__тест__', nameEn: '__test_category__' },
    update: {},
  });
}

const baseBook = (categoryId: string, isbn = '9780000000001') => ({
  isbn,
  title: 'Integration Test Book',
  authors: ['Test Author'],
  language: 'en',
  categoryId,
  totalCopies: 3,
});

// ─── Setup / teardown ─────────────────────────────────────────────────────────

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

  // Ensure seed admin exists
  await request(app.getHttpServer())
    .post('/api/auth/register')
    .send({ email: adminCreds.email, password: adminCreds.password, fullName: 'Admin' })
    .then(() => {
      /* ok if 409 duplicate */
    });

  await prisma.user.updateMany({
    where: { email: adminCreds.email },
    data: { role: 'ADMIN' as const },
  });
});

afterAll(async () => {
  await app.close();
});

// ─── Categories ───────────────────────────────────────────────────────────────

describe('GET /api/categories', () => {
  beforeAll(async () => {
    await seedCategory();
  });

  it('returns list without auth (public endpoint)', async () => {
    const res = await request(app.getHttpServer()).get('/api/categories').expect(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.length).toBeGreaterThan(0);
    expect(res.body[0]).toMatchObject({ id: expect.any(String), nameEn: expect.any(String) });
  });
});

// ─── Books — list ────────────────────────────────────────────────────────────

describe('GET /api/books', () => {
  let categoryId: string;

  beforeAll(async () => {
    const cat = await seedCategory();
    categoryId = cat.id;

    // Seed books needed for filter / FTS tests
    await prisma.book.upsert({
      where: { isbn: '9780000000090' },
      create: {
        isbn: '9780000000090',
        title: 'Абай жолы',
        authors: ['Мұхтар Әуезов'],
        language: 'kk',
        categoryId,
        availableCopies: 2,
        totalCopies: 2,
      },
      update: {},
    });
    await prisma.book.upsert({
      where: { isbn: '9780000000091' },
      create: {
        isbn: '9780000000091',
        title: 'Unavailable Book',
        authors: ['Author'],
        language: 'en',
        categoryId,
        availableCopies: 0,
        totalCopies: 1,
      },
      update: {},
    });
  });

  afterAll(async () => {
    await prisma.book.deleteMany({
      where: { isbn: { in: ['9780000000090', '9780000000091'] } },
    });
    await prisma.category.deleteMany({ where: { nameEn: '__test_category__' } });
  });

  it('returns paginated list without auth', async () => {
    const res = await request(app.getHttpServer()).get('/api/books').expect(200);
    expect(res.body).toMatchObject({
      data: expect.any(Array),
      meta: { total: expect.any(Number), page: 1, pageSize: 20 },
    });
  });

  it('filters by language=kk', async () => {
    const res = await request(app.getHttpServer()).get('/api/books?language=kk').expect(200);
    expect(res.body.data.length).toBeGreaterThan(0);
    res.body.data.forEach((b: { language: string }) => expect(b.language).toBe('kk'));
  });

  it('filters by available=true', async () => {
    const res = await request(app.getHttpServer()).get('/api/books?available=true').expect(200);
    expect(res.body.data.length).toBeGreaterThan(0);
    res.body.data.forEach((b: { availableCopies: number }) =>
      expect(b.availableCopies).toBeGreaterThan(0),
    );
  });

  it('filters by available=false', async () => {
    const res = await request(app.getHttpServer()).get('/api/books?available=false').expect(200);
    expect(res.body.data.length).toBeGreaterThan(0);
    res.body.data.forEach((b: { availableCopies: number }) => expect(b.availableCopies).toBe(0));
  });

  it('full-text search returns ranked results for "Абай"', async () => {
    const res = await request(app.getHttpServer()).get('/api/books?q=Абай').expect(200);
    expect(res.body.data.length).toBeGreaterThan(0);
    const titles: string[] = res.body.data.map((b: { title: string }) => b.title.toLowerCase());
    expect(titles.some((t) => t.includes('абай'))).toBe(true);
  });

  it('search with empty q after trim falls back to full list', async () => {
    const res = await request(app.getHttpServer()).get('/api/books?q=   ').expect(200);
    expect(res.body.meta.total).toBeGreaterThan(0);
  });

  it('pagination: page=1&pageSize=1 returns exactly 1 book', async () => {
    const res = await request(app.getHttpServer()).get('/api/books?page=1&pageSize=1').expect(200);
    expect(res.body.data.length).toBe(1);
    expect(res.body.meta.pageSize).toBe(1);
  });

  // ── HTTP-layer DTO validation tests ────────────────────────────────────────
  // These exercise the URL → query-string → ValidationPipe → DTO pipeline,
  // not just the service logic. They prove that the @Query() decorator carries
  // the DTO type and that forbidNonWhitelisted is active end-to-end.

  it('?pageSize=5 is accepted and reflected in meta.pageSize (URL→DTO parsing)', async () => {
    const res = await request(app.getHttpServer()).get('/api/books?pageSize=5').expect(200);
    expect(res.body.meta.pageSize).toBe(5);
    expect(res.body.data.length).toBeLessThanOrEqual(5);
    expect(res.body.meta).toMatchObject({
      page: 1,
      pageSize: 5,
      total: expect.any(Number),
      totalPages: expect.any(Number),
    });
  });

  it('?notARealParam=x returns 400 (forbidNonWhitelisted is active and DTO type is resolved)', async () => {
    const res = await request(app.getHttpServer()).get('/api/books?notARealParam=x').expect(400);
    expect(res.body.message).toEqual(
      expect.arrayContaining([expect.stringContaining('notARealParam')]),
    );
  });
});

// ─── Books — CRUD ─────────────────────────────────────────────────────────────

describe('POST /api/books', () => {
  let token: string;
  let categoryId: string;

  beforeAll(async () => {
    token = await getAdminToken();
    const cat = await seedCategory();
    categoryId = cat.id;
  });

  afterEach(async () => {
    await prisma.book.deleteMany({ where: { isbn: { startsWith: '97800000000' } } });
  });

  it('creates a book when authenticated as ADMIN', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/books')
      .set('Authorization', `Bearer ${token}`)
      .send(baseBook(categoryId))
      .expect(201);

    expect(res.body).toMatchObject({
      isbn: '9780000000001',
      title: 'Integration Test Book',
      totalCopies: 3,
      availableCopies: 3,
    });
  });

  it('returns 401 without token', async () => {
    await request(app.getHttpServer()).post('/api/books').send(baseBook(categoryId)).expect(401);
  });

  it('returns 409 for duplicate ISBN', async () => {
    await prisma.book.create({
      data: { ...baseBook(categoryId), availableCopies: 3 },
    });

    await request(app.getHttpServer())
      .post('/api/books')
      .set('Authorization', `Bearer ${token}`)
      .send(baseBook(categoryId))
      .expect(409);
  });

  it('returns 400 for missing required field', async () => {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { isbn: _isbn, ...noIsbn } = baseBook(categoryId);
    await request(app.getHttpServer())
      .post('/api/books')
      .set('Authorization', `Bearer ${token}`)
      .send(noIsbn)
      .expect(400);
  });
});

describe('GET /api/books/:id', () => {
  let bookId: string;
  let categoryId: string;

  beforeAll(async () => {
    const token = await getAdminToken();
    const cat = await seedCategory();
    categoryId = cat.id;

    const res = await request(app.getHttpServer())
      .post('/api/books')
      .set('Authorization', `Bearer ${token}`)
      .send(baseBook(categoryId, '9780000000002'));
    bookId = res.body.id as string;
  });

  afterAll(async () => {
    await prisma.book.deleteMany({ where: { isbn: '9780000000002' } });
  });

  it('returns the book', async () => {
    const res = await request(app.getHttpServer()).get(`/api/books/${bookId}`).expect(200);
    expect(res.body.id).toBe(bookId);
  });

  it('returns 404 for unknown id', async () => {
    await request(app.getHttpServer()).get('/api/books/does-not-exist').expect(404);
  });
});

describe('PATCH /api/books/:id', () => {
  let token: string;
  let bookId: string;
  let categoryId: string;

  beforeAll(async () => {
    token = await getAdminToken();
    const cat = await seedCategory();
    categoryId = cat.id;

    const res = await request(app.getHttpServer())
      .post('/api/books')
      .set('Authorization', `Bearer ${token}`)
      .send(baseBook(categoryId, '9780000000003'));
    bookId = res.body.id as string;
  });

  afterAll(async () => {
    await prisma.book.deleteMany({ where: { isbn: { in: ['9780000000003', '9780000000099'] } } });
  });

  it('updates title', async () => {
    const res = await request(app.getHttpServer())
      .patch(`/api/books/${bookId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ title: 'Updated Title' })
      .expect(200);
    expect(res.body.title).toBe('Updated Title');
  });

  it('returns 404 for unknown id', async () => {
    await request(app.getHttpServer())
      .patch('/api/books/no-such-id')
      .set('Authorization', `Bearer ${token}`)
      .send({ title: 'X' })
      .expect(404);
  });
});

describe('DELETE /api/books/:id', () => {
  let token: string;
  let bookId: string;
  let categoryId: string;

  beforeAll(async () => {
    token = await getAdminToken();
    const cat = await seedCategory();
    categoryId = cat.id;

    const res = await request(app.getHttpServer())
      .post('/api/books')
      .set('Authorization', `Bearer ${token}`)
      .send(baseBook(categoryId, '9780000000004'));
    bookId = res.body.id as string;
  });

  it('deletes the book', async () => {
    await request(app.getHttpServer())
      .delete(`/api/books/${bookId}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    await request(app.getHttpServer()).get(`/api/books/${bookId}`).expect(404);
  });
});

// ─── Bulk import ──────────────────────────────────────────────────────────────

describe('POST /api/books/bulk-import', () => {
  let token: string;
  let categoryId: string;

  beforeAll(async () => {
    token = await getAdminToken();
    const cat = await seedCategory();
    categoryId = cat.id;
  });

  afterEach(async () => {
    await prisma.book.deleteMany({ where: { isbn: { startsWith: '97800000000' } } });
  });

  const makeCsv = (isbn: string) =>
    `isbn,title,authors,language,categoryId,totalCopies\n${isbn},CSV Book,Author One,en,${categoryId},2`;

  it('imports a new book from CSV', async () => {
    const csv = makeCsv('9780000000010');
    const res = await request(app.getHttpServer())
      .post('/api/books/bulk-import')
      .set('Authorization', `Bearer ${token}`)
      .attach('file', Buffer.from(csv), { filename: 'books.csv', contentType: 'text/csv' })
      .expect(201);

    expect(res.body).toMatchObject({ created: 1, skipped: 0, updated: 0, failures: [] });
  });

  it('skips existing ISBN by default (mode=skip)', async () => {
    await prisma.book.create({
      data: {
        isbn: '9780000000011',
        title: 'Existing',
        authors: ['A'],
        language: 'en',
        categoryId,
        availableCopies: 1,
      },
    });

    const csv = makeCsv('9780000000011');
    const res = await request(app.getHttpServer())
      .post('/api/books/bulk-import')
      .set('Authorization', `Bearer ${token}`)
      .attach('file', Buffer.from(csv), { filename: 'books.csv', contentType: 'text/csv' })
      .expect(201);

    expect(res.body).toMatchObject({ created: 0, skipped: 1, updated: 0 });
  });

  it('upserts existing ISBN when mode=upsert', async () => {
    await prisma.book.create({
      data: {
        isbn: '9780000000012',
        title: 'Old Title',
        authors: ['A'],
        language: 'en',
        categoryId,
        availableCopies: 1,
      },
    });

    const csv = `isbn,title,authors,language,categoryId,totalCopies\n9780000000012,New Title,Author One,en,${categoryId},2`;
    const res = await request(app.getHttpServer())
      .post('/api/books/bulk-import?mode=upsert')
      .set('Authorization', `Bearer ${token}`)
      .attach('file', Buffer.from(csv), { filename: 'books.csv', contentType: 'text/csv' })
      .expect(201);

    expect(res.body).toMatchObject({ updated: 1, created: 0, skipped: 0 });
    const book = await prisma.book.findUnique({ where: { isbn: '9780000000012' } });
    expect(book?.title).toBe('New Title');
  });

  it('returns 403 for STUDENT (ADMIN only endpoint)', async () => {
    const creds = { email: 'student_bulk@test.com', password: 'Student12', fullName: 'Student' };
    const reg = await request(app.getHttpServer()).post('/api/auth/register').send(creds);
    // Use the register token, or fall back to login if user already exists (409)
    const studentToken = (
      reg.status === 201
        ? (reg.body.accessToken as string)
        : (
            await request(app.getHttpServer())
              .post('/api/auth/login')
              .send({ email: creds.email, password: creds.password })
          ).body.accessToken
    ) as string;

    await request(app.getHttpServer())
      .post('/api/books/bulk-import')
      .set('Authorization', `Bearer ${studentToken}`)
      .attach('file', Buffer.from(makeCsv('9780000000013')), {
        filename: 'books.csv',
        contentType: 'text/csv',
      })
      .expect(403);
  });
});
