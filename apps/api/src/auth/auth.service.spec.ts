/* eslint-disable @typescript-eslint/no-unsafe-assignment */
/* eslint-disable @typescript-eslint/unbound-method */
import { BadRequestException, ConflictException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Role } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import type { Response } from 'express';
import { AuthService } from './auth.service';

// ── Helpers ───────────────────────────────────────────────────────────────────

const mockRes = () => ({ cookie: jest.fn(), clearCookie: jest.fn() }) as unknown as Response;

const baseUser = {
  id: 'user-1',
  email: 'test@example.com',
  fullName: 'Test User',
  passwordHash: '',
  role: Role.STUDENT,
  language: 'en',
  theme: 'system',
  isActive: true,
  failedLogins: 0,
  lockedUntil: null,
  createdAt: new Date(),
  updatedAt: new Date(),
};

// ── Mocks ─────────────────────────────────────────────────────────────────────

const makePrisma = () => ({
  user: {
    findUnique: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
  },
});

const makeRedis = () => ({
  get: jest.fn(),
  set: jest.fn(),
  setex: jest.fn(),
  del: jest.fn(),
  exists: jest.fn(),
});

const makeJwt = () => ({
  sign: jest.fn().mockReturnValue('signed-token'),
  verifyAsync: jest.fn(),
});

const makeEmail = () => ({
  sendPasswordReset: jest.fn(),
  sendReservationReady: jest.fn(),
  sendLoanReminder: jest.fn(),
});

const makeService = (
  overrides: Partial<{
    prisma: ReturnType<typeof makePrisma>;
    redis: ReturnType<typeof makeRedis>;
    jwt: ReturnType<typeof makeJwt>;
    email: ReturnType<typeof makeEmail>;
  }> = {},
) => {
  const prisma = overrides.prisma ?? makePrisma();
  const redis = overrides.redis ?? makeRedis();
  const jwt = overrides.jwt ?? makeJwt();
  const email = overrides.email ?? makeEmail();
  const svc = new AuthService(prisma as never, jwt as unknown as JwtService, redis as never, email);
  return { svc, prisma, redis, jwt, email };
};

// ── Register ──────────────────────────────────────────────────────────────────

describe('AuthService.register', () => {
  it('creates a STUDENT and returns user + accessToken', async () => {
    const { svc, prisma } = makeService();
    prisma.user.findUnique.mockResolvedValue(null);
    prisma.user.create.mockResolvedValue({ ...baseUser });

    const res = mockRes();
    const result = await svc.register(
      { email: 'a@b.com', password: 'Pass1234', fullName: 'Alice' },
      res,
    );

    expect(result.accessToken).toBe('signed-token');
    expect(result.user.role).toBe(Role.STUDENT);
    expect(prisma.user.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ role: Role.STUDENT }) }),
    );
    expect(res.cookie).toHaveBeenCalled();
  });

  it('throws ConflictException when email already exists', async () => {
    const { svc, prisma } = makeService();
    prisma.user.findUnique.mockResolvedValue(baseUser);

    await expect(
      svc.register({ email: 'a@b.com', password: 'Pass1234', fullName: 'Alice' }, mockRes()),
    ).rejects.toBeInstanceOf(ConflictException);
  });
});

// ── Login ─────────────────────────────────────────────────────────────────────

describe('AuthService.login', () => {
  beforeAll(async () => {
    baseUser.passwordHash = await bcrypt.hash('Correct1', 4);
  });

  it('returns tokens and resets lockout state on success', async () => {
    const { svc, prisma } = makeService();
    prisma.user.findUnique.mockResolvedValue({ ...baseUser });
    prisma.user.update.mockResolvedValue({});

    const result = await svc.login({ email: baseUser.email, password: 'Correct1' }, mockRes());

    expect(result.accessToken).toBeDefined();
    expect(prisma.user.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { failedLogins: 0, lockedUntil: null } }),
    );
  });

  it('throws UnauthorizedException for wrong password and increments failedLogins', async () => {
    const { svc, prisma } = makeService();
    prisma.user.findUnique.mockResolvedValue({ ...baseUser, failedLogins: 0 });
    prisma.user.update.mockResolvedValue({});

    await expect(
      svc.login({ email: baseUser.email, password: 'Wrong1234' }, mockRes()),
    ).rejects.toBeInstanceOf(UnauthorizedException);

    expect(prisma.user.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ failedLogins: 1 }) }),
    );
  });

  it('does NOT increment failedLogins when user is not found', async () => {
    const { svc, prisma } = makeService();
    prisma.user.findUnique.mockResolvedValue(null);

    await expect(
      svc.login({ email: 'nobody@x.com', password: 'Pass1234' }, mockRes()),
    ).rejects.toBeInstanceOf(UnauthorizedException);

    expect(prisma.user.update).not.toHaveBeenCalled();
  });

  it('throws UnauthorizedException with lock time for locked account', async () => {
    const { svc, prisma } = makeService();
    const lockedUntil = new Date(Date.now() + 5 * 60 * 1000);
    prisma.user.findUnique.mockResolvedValue({ ...baseUser, lockedUntil });

    await expect(
      svc.login({ email: baseUser.email, password: 'Correct1' }, mockRes()),
    ).rejects.toMatchObject({
      message: expect.stringContaining(lockedUntil.toISOString()),
    });
  });

  it('sets lockedUntil on the 5th failed attempt', async () => {
    const { svc, prisma } = makeService();
    prisma.user.findUnique.mockResolvedValue({ ...baseUser, failedLogins: 4 });
    prisma.user.update.mockResolvedValue({});

    await expect(
      svc.login({ email: baseUser.email, password: 'Wrong1234' }, mockRes()),
    ).rejects.toBeInstanceOf(UnauthorizedException);

    expect(prisma.user.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          failedLogins: 5,
          lockedUntil: expect.any(Date),
        }),
      }),
    );
  });
});

// ── Lockout ───────────────────────────────────────────────────────────────────

describe('lockout behaviour', () => {
  beforeAll(async () => {
    baseUser.passwordHash = await bcrypt.hash('Correct1', 4);
  });

  it('increments failedLogins on wrong password but resets on success', async () => {
    const { svc, prisma } = makeService();
    prisma.user.findUnique.mockResolvedValue({ ...baseUser, failedLogins: 2 });
    prisma.user.update.mockResolvedValue({});

    // Wrong password
    await expect(
      svc.login({ email: baseUser.email, password: 'Bad1pass' }, mockRes()),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(prisma.user.update).toHaveBeenLastCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ failedLogins: 3 }) }),
    );

    // Correct password
    prisma.user.findUnique.mockResolvedValue({ ...baseUser, failedLogins: 3 });
    await svc.login({ email: baseUser.email, password: 'Correct1' }, mockRes());
    expect(prisma.user.update).toHaveBeenLastCalledWith(
      expect.objectContaining({ data: { failedLogins: 0, lockedUntil: null } }),
    );
  });
});

// ── Refresh ───────────────────────────────────────────────────────────────────

describe('AuthService.refresh', () => {
  const jti = 'test-jti-123';
  const exp = Math.floor(Date.now() / 1000) + 600;

  it('returns new accessToken and blacklists old jti', async () => {
    const { svc, prisma, redis, jwt } = makeService();
    jwt.verifyAsync.mockResolvedValue({ sub: 'user-1', jti, exp });
    redis.exists.mockResolvedValue(0);
    prisma.user.findUnique.mockResolvedValue({ ...baseUser });
    redis.setex.mockResolvedValue('OK');

    const result = await svc.refresh('valid-refresh-token', mockRes());

    expect(result.accessToken).toBeDefined();
    expect(redis.setex).toHaveBeenCalledWith(`refresh_bl:${jti}`, expect.any(Number), '1');
  });

  it('throws UnauthorizedException for invalid JWT', async () => {
    const { svc, jwt } = makeService();
    jwt.verifyAsync.mockRejectedValue(new Error('invalid'));

    await expect(svc.refresh('bad-token', mockRes())).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('throws UnauthorizedException for blacklisted jti', async () => {
    const { svc, redis, jwt } = makeService();
    jwt.verifyAsync.mockResolvedValue({ sub: 'user-1', jti, exp });
    redis.exists.mockResolvedValue(1); // already blacklisted

    await expect(svc.refresh('revoked-token', mockRes())).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('old jti is in blacklist after rotation — second use rejected', async () => {
    const { svc, prisma, redis, jwt } = makeService();
    jwt.verifyAsync.mockResolvedValue({ sub: 'user-1', jti, exp });
    redis.exists.mockResolvedValueOnce(0).mockResolvedValueOnce(1); // 2nd call = blacklisted
    prisma.user.findUnique.mockResolvedValue({ ...baseUser });
    redis.setex.mockResolvedValue('OK');

    // First use succeeds
    await svc.refresh('token', mockRes());

    // Second use: jti now blacklisted
    await expect(svc.refresh('token', mockRes())).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('throws when no refresh token provided', async () => {
    const { svc } = makeService();
    await expect(svc.refresh(undefined, mockRes())).rejects.toBeInstanceOf(UnauthorizedException);
  });
});

// ── Forgot password ───────────────────────────────────────────────────────────

describe('AuthService.forgotPassword', () => {
  it('stores hashed token in Redis and calls EmailService when user exists', async () => {
    const { svc, prisma, redis, email } = makeService();
    prisma.user.findUnique.mockResolvedValue({ ...baseUser });
    redis.setex.mockResolvedValue('OK');

    await svc.forgotPassword({ email: baseUser.email });

    expect(redis.setex).toHaveBeenCalledWith(
      expect.stringMatching(/^pw_reset:/),
      expect.any(Number),
      baseUser.id,
    );
    expect(email.sendPasswordReset).toHaveBeenCalledWith(baseUser.email, expect.any(String));
  });

  it('returns 200 (no throw) even when email does not exist — prevents enumeration', async () => {
    const { svc, prisma, redis } = makeService();
    prisma.user.findUnique.mockResolvedValue(null);

    await expect(svc.forgotPassword({ email: 'ghost@x.com' })).resolves.toBeUndefined();
    expect(redis.setex).not.toHaveBeenCalled();
  });
});

// ── Reset password ────────────────────────────────────────────────────────────

describe('AuthService.resetPassword', () => {
  it('changes passwordHash and clears lockout when token is valid', async () => {
    const { svc, prisma, redis } = makeService();
    redis.get.mockResolvedValue('user-1');
    redis.del.mockResolvedValue(1);
    prisma.user.update.mockResolvedValue({});

    await svc.resetPassword({ token: 'valid-token', newPassword: 'NewPass1' });

    expect(redis.del).toHaveBeenCalled();
    expect(prisma.user.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          failedLogins: 0,
          lockedUntil: null,
        }),
      }),
    );
  });

  it('throws BadRequestException for expired / missing token', async () => {
    const { svc, redis } = makeService();
    redis.get.mockResolvedValue(null);

    await expect(
      svc.resetPassword({ token: 'expired', newPassword: 'NewPass1' }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('throws BadRequestException on second use (token already deleted)', async () => {
    const { svc, prisma, redis } = makeService();
    redis.get.mockResolvedValueOnce('user-1').mockResolvedValueOnce(null);
    redis.del.mockResolvedValue(1);
    prisma.user.update.mockResolvedValue({});

    await svc.resetPassword({ token: 'use-once', newPassword: 'NewPass1' });
    await expect(
      svc.resetPassword({ token: 'use-once', newPassword: 'NewPass1' }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
