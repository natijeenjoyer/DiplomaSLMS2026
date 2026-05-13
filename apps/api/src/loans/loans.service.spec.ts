import { ConflictException, ForbiddenException } from '@nestjs/common';
import { Prisma, LoanStatus, Role } from '@prisma/client';
import type { AuthUser } from '../auth/decorators/current-user.decorator';
import { LoansService } from './loans.service';

// ── Fixtures ──────────────────────────────────────────────────────────────────

const baseUser = {
  id: 'user-1',
  email: 'u@test.com',
  fullName: 'Test User',
  isActive: true,
  role: Role.STUDENT,
};

const baseLoan = {
  id: 'loan-1',
  userId: 'other-user',
  bookId: 'book-1',
  status: LoanStatus.ACTIVE,
  renewedCount: 0,
  dueAt: new Date(Date.now() + 86400_000 * 7),
  checkedOutAt: new Date(),
  returnedAt: null,
  createdAt: new Date(),
  updatedAt: new Date(),
  book: { id: 'book-1', title: 'Test Book' },
};

// ── Mock factories ─────────────────────────────────────────────────────────────

const makePrisma = () => ({
  user: { findUnique: jest.fn() },
  loan: { findUnique: jest.fn(), count: jest.fn(), update: jest.fn(), create: jest.fn() },
  $transaction: jest.fn(),
});

const makeSettings = () => ({
  getNumber: jest
    .fn()
    .mockImplementation((_key: string, fallback: number) => Promise.resolve(fallback)),
});

const makeEmail = () => ({
  sendReservationReady: jest.fn(),
  sendLoanReminder: jest.fn(),
});

const makeService = () => {
  const prisma = makePrisma();
  const settings = makeSettings();
  const email = makeEmail();
  const svc = new LoansService(prisma as never, settings as never, email as never);
  return { svc, prisma, settings, email };
};

// ── LoansService.create ────────────────────────────────────────────────────────

describe('LoansService.create', () => {
  it('throws ConflictException when book has 0 available copies', async () => {
    const { svc, prisma } = makeService();
    prisma.user.findUnique.mockResolvedValue({ ...baseUser });
    prisma.loan.count.mockResolvedValue(0);

    const p2025 = new Prisma.PrismaClientKnownRequestError('Record not found', {
      code: 'P2025',
      clientVersion: '5.0.0',
    });
    const tx = {
      book: { update: jest.fn().mockRejectedValue(p2025) },
      loan: { create: jest.fn() },
    };
    prisma.$transaction.mockImplementation((fn: (tx: unknown) => Promise<unknown>) => fn(tx));

    await expect(svc.create({ userId: 'user-1', bookId: 'book-1' })).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('throws ForbiddenException when user account is inactive', async () => {
    const { svc, prisma } = makeService();
    prisma.user.findUnique.mockResolvedValue({ ...baseUser, isActive: false });

    await expect(svc.create({ userId: 'user-1', bookId: 'book-1' })).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });
});

// ── LoansService.renew ─────────────────────────────────────────────────────────

describe('LoansService.renew', () => {
  it("throws ForbiddenException when STUDENT renews another user's loan", async () => {
    const { svc, prisma } = makeService();
    prisma.loan.findUnique.mockResolvedValue({ ...baseLoan, userId: 'other-user' });

    const caller: AuthUser = { id: 'my-user', email: 'me@test.com', role: Role.STUDENT };
    await expect(svc.renew('loan-1', caller)).rejects.toBeInstanceOf(ForbiddenException);
  });
});
