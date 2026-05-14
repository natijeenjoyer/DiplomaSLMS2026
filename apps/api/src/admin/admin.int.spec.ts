/* eslint-disable @typescript-eslint/no-unsafe-assignment */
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

async function login(email: string, password: string): Promise<string> {
  const res = await request(app.getHttpServer())
    .post('/api/auth/login')
    .send({ email, password })
    .expect(200);
  return res.body.accessToken as string;
}

async function getAdminToken() {
  return login(adminCreds.email, adminCreds.password);
}

async function registerStudent(email: string, password = 'Student12!'): Promise<string> {
  const reg = await request(app.getHttpServer())
    .post('/api/auth/register')
    .send({ email, password, fullName: email.split('@')[0] });
  if (reg.status === 201) return reg.body.accessToken as string;
  return login(email, password);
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
  await prisma.user.deleteMany({
    where: {
      email: {
        in: [
          'admin_int_student@test.com',
          'admin_int_librarian@test.com',
          'admin_int_librarian_ro@test.com',
          'admin_int_audit_target@test.com',
        ],
      },
    },
  });
  await app.close();
});

// ─── 1. STUDENT gets 403 on admin/stats ───────────────────────────────────────

describe('Role enforcement — admin endpoints', () => {
  let studentToken: string;
  let librarianToken: string;

  beforeAll(async () => {
    studentToken = await registerStudent('admin_int_student@test.com');

    const adminToken = await getAdminToken();
    await request(app.getHttpServer())
      .post('/api/admin/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        email: 'admin_int_librarian_ro@test.com',
        password: 'Librarian12!',
        fullName: 'Role Test Librarian',
        role: 'LIBRARIAN',
      });
    librarianToken = await login('admin_int_librarian_ro@test.com', 'Librarian12!');
  });

  it('GET /api/admin/stats returns 403 for STUDENT', async () => {
    await request(app.getHttpServer())
      .get('/api/admin/stats')
      .set('Authorization', `Bearer ${studentToken}`)
      .expect(403);
  });

  it('GET /api/admin/users returns 403 for STUDENT', async () => {
    await request(app.getHttpServer())
      .get('/api/admin/users')
      .set('Authorization', `Bearer ${studentToken}`)
      .expect(403);
  });

  it('GET /api/admin/users returns 200 for LIBRARIAN', async () => {
    await request(app.getHttpServer())
      .get('/api/admin/users')
      .set('Authorization', `Bearer ${librarianToken}`)
      .expect(200);
  });

  it('GET /api/admin/stats returns 403 for LIBRARIAN', async () => {
    await request(app.getHttpServer())
      .get('/api/admin/stats')
      .set('Authorization', `Bearer ${librarianToken}`)
      .expect(403);
  });
});

// ─── 2. Stats shape ────────────────────────────────────────────────────────────

describe('GET /api/admin/stats', () => {
  it('returns all required keys with numeric values', async () => {
    const token = await getAdminToken();
    const res = await request(app.getHttpServer())
      .get('/api/admin/stats')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(res.body).toMatchObject({
      totalBooks: expect.any(Number),
      totalUsers: expect.any(Number),
      activeLoans: expect.any(Number),
      overdueLoans: expect.any(Number),
      totalReservations: expect.any(Number),
      dailyCheckouts: expect.any(Array),
      topCategories: expect.any(Array),
    });
  });
});

// ─── 3. Settings PATCH + GET round-trip ───────────────────────────────────────

describe('PATCH /api/admin/settings', () => {
  afterAll(async () => {
    // Restore to default by removing the test-set value
    await prisma.setting.deleteMany({ where: { key: 'fine_rate_per_day_kzt' } });
  });

  it('updates a setting value and GET reflects it', async () => {
    const token = await getAdminToken();

    await request(app.getHttpServer())
      .patch('/api/admin/settings')
      .set('Authorization', `Bearer ${token}`)
      .send({ fine_rate_per_day_kzt: 99 })
      .expect(200);

    const res = await request(app.getHttpServer())
      .get('/api/admin/settings')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(res.body.fine_rate_per_day_kzt).toBe(99);
  });
});

// ─── 4. POST /api/admin/users — create LIBRARIAN ──────────────────────────────

describe('POST /api/admin/users', () => {
  afterAll(async () => {
    await prisma.user.deleteMany({ where: { email: 'admin_int_librarian@test.com' } });
  });

  it('creates a LIBRARIAN account and response has no passwordHash', async () => {
    const token = await getAdminToken();

    const res = await request(app.getHttpServer())
      .post('/api/admin/users')
      .set('Authorization', `Bearer ${token}`)
      .send({
        email: 'admin_int_librarian@test.com',
        password: 'Librarian12!',
        fullName: 'New Librarian',
        role: 'LIBRARIAN',
      })
      .expect(201);

    expect(res.body.role).toBe('LIBRARIAN');
    expect(res.body).not.toHaveProperty('passwordHash');
    expect(res.body.email).toBe('admin_int_librarian@test.com');
  });

  it('returns 400 when role=STUDENT is submitted', async () => {
    const token = await getAdminToken();

    await request(app.getHttpServer())
      .post('/api/admin/users')
      .set('Authorization', `Bearer ${token}`)
      .send({
        email: 'anyone@test.com',
        password: 'Student12!',
        fullName: 'Student Attempt',
        role: 'STUDENT',
      })
      .expect(400);
  });
});

// ─── 5. Audit log — password not stored in payload ────────────────────────────

describe('Audit log — redaction proof', () => {
  afterAll(async () => {
    await prisma.user.deleteMany({ where: { email: 'admin_int_audit_target@test.com' } });
    await prisma.auditLog.deleteMany({ where: { entity: 'users', entityId: { not: '' } } });
  });

  it('POST /api/admin/users audit entry: email/role present, password absent', async () => {
    const token = await getAdminToken();

    const createRes = await request(app.getHttpServer())
      .post('/api/admin/users')
      .set('Authorization', `Bearer ${token}`)
      .send({
        email: 'admin_int_audit_target@test.com',
        password: 'Secret123!',
        fullName: 'Audit Target',
        role: 'LIBRARIAN',
      })
      .expect(201);

    const createdId = createRes.body.id as string;

    // Give the async tap a moment to flush
    await new Promise((r) => setTimeout(r, 100));

    const auditRes = await request(app.getHttpServer())
      .get('/api/admin/audit-log?entity=users')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    const entry = (
      auditRes.body.data as Array<{ entityId: string; payload: Record<string, unknown> }>
    ).find((e) => e.entityId === createdId);

    expect(entry).toBeDefined();
    expect(entry!.payload).toHaveProperty('email', 'admin_int_audit_target@test.com');
    expect(entry!.payload).toHaveProperty('fullName', 'Audit Target');
    expect(entry!.payload).toHaveProperty('role', 'LIBRARIAN');
    expect(entry!.payload).not.toHaveProperty('password');
    expect(entry!.payload).not.toHaveProperty('passwordHash');
  });
});
