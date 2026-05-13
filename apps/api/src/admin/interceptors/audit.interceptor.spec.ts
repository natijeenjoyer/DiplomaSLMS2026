/* eslint-disable @typescript-eslint/no-unsafe-assignment */
/* eslint-disable @typescript-eslint/no-unsafe-return */
/* eslint-disable @typescript-eslint/no-unsafe-member-access */

import { ExecutionContext } from '@nestjs/common';
import { of, lastValueFrom } from 'rxjs';
import { AuditInterceptor } from './audit.interceptor';

// ── Helpers ────────────────────────────────────────────────────────────────────

const makePrisma = () => ({
  auditLog: { create: jest.fn().mockResolvedValue({}) },
});

function makeContext(overrides: {
  method?: string;
  path?: string;
  routePath?: string;
  params?: Record<string, string>;
  body?: Record<string, unknown>;
  userId?: string;
  statusCode?: number;
}): ExecutionContext {
  const {
    method = 'POST',
    path = '/api/books',
    routePath = '/api/books',
    params = {},
    body = {},
    userId = 'actor-1',
    statusCode = 201,
  } = overrides;

  const req: any = {
    method,
    path,
    baseUrl: '',
    route: { path: routePath },
    params,
    body,
    user: userId ? { id: userId } : undefined,
  };
  const res: any = { statusCode };

  return {
    switchToHttp: () => ({
      getRequest: () => req,
      getResponse: () => res,
    }),
  } as unknown as ExecutionContext;
}

function makeHandler(returnValue: unknown = { id: 'res-id-1' }) {
  return { handle: () => of(returnValue) };
}

// ── Tests ──────────────────────────────────────────────────────────────────────

describe('AuditInterceptor', () => {
  it('redacts password from stored payload', async () => {
    const prisma = makePrisma();
    const interceptor = new AuditInterceptor(prisma as never);

    const ctx = makeContext({
      body: { email: 'a@b.com', password: 'Secret123', role: 'LIBRARIAN' },
    });
    await lastValueFrom(interceptor.intercept(ctx, makeHandler()));

    expect(prisma.auditLog.create).toHaveBeenCalledTimes(1);
    const payload = prisma.auditLog.create.mock.calls[0][0].data.payload as Record<string, unknown>;
    expect(payload).not.toHaveProperty('password');
    expect(payload).toHaveProperty('email', 'a@b.com');
    expect(payload).toHaveProperty('role', 'LIBRARIAN');
  });

  it('skips GET requests — no audit row written', async () => {
    const prisma = makePrisma();
    const interceptor = new AuditInterceptor(prisma as never);

    const ctx = makeContext({ method: 'GET', path: '/api/books', routePath: '/api/books' });
    await lastValueFrom(interceptor.intercept(ctx, makeHandler()));

    expect(prisma.auditLog.create).not.toHaveBeenCalled();
  });

  it('skips POST /api/auth/login — no audit row written', async () => {
    const prisma = makePrisma();
    const interceptor = new AuditInterceptor(prisma as never);

    const ctx = makeContext({
      method: 'POST',
      path: '/api/auth/login',
      routePath: '/api/auth/login',
      body: { email: 'a@b.com', password: 'x' },
    });
    await lastValueFrom(interceptor.intercept(ctx, makeHandler()));

    expect(prisma.auditLog.create).not.toHaveBeenCalled();
  });

  it('derives entity="books" and entityId from response body for POST /api/books', async () => {
    const prisma = makePrisma();
    const interceptor = new AuditInterceptor(prisma as never);

    const ctx = makeContext({
      method: 'POST',
      path: '/api/books',
      routePath: '/api/books',
      body: { isbn: '123', title: 'Test' },
    });
    await lastValueFrom(interceptor.intercept(ctx, makeHandler({ id: 'book-abc' })));

    const data = prisma.auditLog.create.mock.calls[0][0].data;
    expect(data.entity).toBe('books');
    expect(data.entityId).toBe('book-abc');
    expect(data.action).toBe('POST /api/books');
  });

  it('derives entity="loans" and entityId from req.params.id for PATCH /api/loans/:id/return', async () => {
    const prisma = makePrisma();
    const interceptor = new AuditInterceptor(prisma as never);

    const ctx = makeContext({
      method: 'PATCH',
      path: '/api/loans/loan-xyz/return',
      routePath: '/api/loans/:id/return',
      params: { id: 'loan-xyz' },
    });
    await lastValueFrom(interceptor.intercept(ctx, makeHandler({ status: 'RETURNED' })));

    const data = prisma.auditLog.create.mock.calls[0][0].data;
    expect(data.entity).toBe('loans');
    expect(data.entityId).toBe('loan-xyz');
    expect(data.action).toBe('PATCH /api/loans/:id/return');
  });

  it('does NOT write an audit row for non-2xx responses', async () => {
    const prisma = makePrisma();
    const interceptor = new AuditInterceptor(prisma as never);

    const ctx = makeContext({ method: 'POST', statusCode: 400 });
    await lastValueFrom(interceptor.intercept(ctx, makeHandler()));

    // tap fires but statusCode check prevents the write
    expect(prisma.auditLog.create).not.toHaveBeenCalled();
  });
});
