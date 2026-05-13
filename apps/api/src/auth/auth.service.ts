import {
  BadRequestException,
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Role } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';
import type { Response } from 'express';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';
import { EmailService } from '../email/email.service';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';

const LOCKOUT_ATTEMPTS = 5;
const LOCKOUT_MS = 15 * 60 * 1000;
const REFRESH_COOKIE = 'refreshToken';

interface TokenPayload {
  sub: string;
  email: string;
  role: Role;
}

interface RefreshPayload {
  sub: string;
  jti: string;
  exp: number; // standard JWT claim, populated by the library on verify
}

@Injectable()
export class AuthService {
  private readonly bcryptCost: number;
  private readonly resetTtlSec: number;
  private readonly refreshTtlSec: number;

  constructor(
    private prisma: PrismaService,
    private jwt: JwtService,
    private redis: RedisService,
    private email: EmailService,
  ) {
    this.bcryptCost = Number(process.env.BCRYPT_COST ?? 12);
    this.resetTtlSec = Number(process.env.RESET_TOKEN_TTL_MIN ?? 30) * 60;
    this.refreshTtlSec = this.parseDurationToSeconds(process.env.JWT_REFRESH_EXPIRES_IN ?? '7d');
  }

  // ── Register ───────────────────────────────────────────────────────────────

  async register(dto: RegisterDto, res: Response) {
    const existing = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });
    if (existing) throw new ConflictException('Email already in use');

    const passwordHash = await bcrypt.hash(dto.password, this.bcryptCost);
    const user = await this.prisma.user.create({
      data: {
        email: dto.email,
        passwordHash,
        fullName: dto.fullName,
        role: Role.STUDENT,
      },
      select: { id: true, email: true, fullName: true, role: true, language: true, theme: true },
    });

    const { accessToken } = this.issueTokens(user.id, user.email, user.role, res);
    return { user, accessToken };
  }

  // ── Login ──────────────────────────────────────────────────────────────────

  async login(dto: LoginDto, res: Response) {
    const user = await this.prisma.user.findUnique({ where: { email: dto.email } });

    if (!user) {
      // Same timing as a real compare to prevent user-enumeration via latency
      await bcrypt.compare(
        dto.password,
        '$2b$12$invalidhashpadding000000000000000000000000000000000000000',
      );
      throw new UnauthorizedException('Invalid credentials');
    }

    if (user.lockedUntil && user.lockedUntil > new Date()) {
      throw new UnauthorizedException(`Account locked until ${user.lockedUntil.toISOString()}`);
    }

    const valid = await bcrypt.compare(dto.password, user.passwordHash);

    if (!valid) {
      const newCount = user.failedLogins + 1;
      await this.prisma.user.update({
        where: { id: user.id },
        data: {
          failedLogins: newCount,
          ...(newCount >= LOCKOUT_ATTEMPTS && {
            lockedUntil: new Date(Date.now() + LOCKOUT_MS),
          }),
        },
      });
      throw new UnauthorizedException('Invalid credentials');
    }

    // Reset lockout on success
    await this.prisma.user.update({
      where: { id: user.id },
      data: { failedLogins: 0, lockedUntil: null },
    });

    const safeUser = {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      role: user.role,
      language: user.language,
      theme: user.theme,
    };
    const { accessToken } = this.issueTokens(user.id, user.email, user.role, res);
    return { user: safeUser, accessToken };
  }

  // ── Refresh ────────────────────────────────────────────────────────────────

  async refresh(refreshToken: string | undefined, res: Response) {
    if (!refreshToken) throw new UnauthorizedException('No refresh token');

    let payload: RefreshPayload;
    try {
      payload = await this.jwt.verifyAsync<RefreshPayload>(refreshToken, {
        secret: process.env.JWT_REFRESH_SECRET,
      });
    } catch {
      throw new UnauthorizedException('Invalid refresh token');
    }

    const blacklistKey = `refresh_bl:${payload.jti}`;
    if (await this.redis.exists(blacklistKey)) {
      throw new UnauthorizedException('Refresh token revoked');
    }

    // Blacklist old jti for its remaining lifetime
    const remainingSec = Math.max(0, payload.exp - Math.floor(Date.now() / 1000));
    if (remainingSec > 0) await this.redis.setex(blacklistKey, remainingSec, '1');

    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      select: { id: true, email: true, role: true, isActive: true },
    });
    if (!user || !user.isActive) throw new UnauthorizedException();

    const { accessToken } = this.issueTokens(user.id, user.email, user.role, res);
    return { accessToken };
  }

  // ── Logout ─────────────────────────────────────────────────────────────────

  async logout(refreshToken: string | undefined, res: Response) {
    if (refreshToken) {
      try {
        const payload = await this.jwt.verifyAsync<RefreshPayload>(refreshToken, {
          secret: process.env.JWT_REFRESH_SECRET,
        });
        const remainingSec = Math.max(0, payload.exp - Math.floor(Date.now() / 1000));
        if (remainingSec > 0) {
          await this.redis.setex(`refresh_bl:${payload.jti}`, remainingSec, '1');
        }
      } catch {
        // Expired or invalid — nothing to blacklist
      }
    }
    res.clearCookie(REFRESH_COOKIE, { path: '/api/auth' });
    return { message: 'Logged out' };
  }

  // ── Forgot password ────────────────────────────────────────────────────────

  async forgotPassword(dto: ForgotPasswordDto) {
    const user = await this.prisma.user.findUnique({ where: { email: dto.email } });

    if (!user) {
      // Simulate work to prevent email-enumeration via response-time delta
      await new Promise((r) => setTimeout(r, 200));
      return;
    }

    const token = crypto.randomBytes(32).toString('hex');
    const hash = crypto.createHash('sha256').update(token).digest('hex');
    await this.redis.setex(`pw_reset:${hash}`, this.resetTtlSec, user.id);
    this.email.sendPasswordReset(user.email, token);
  }

  // ── Admin: generate reset token (no email sent) ───────────────────────────

  async generateResetToken(userId: string): Promise<string> {
    const token = crypto.randomBytes(32).toString('hex');
    const hash = crypto.createHash('sha256').update(token).digest('hex');
    await this.redis.setex(`pw_reset:${hash}`, this.resetTtlSec, userId);
    return token;
  }

  // ── Reset password ─────────────────────────────────────────────────────────

  async resetPassword(dto: ResetPasswordDto) {
    const hash = crypto.createHash('sha256').update(dto.token).digest('hex');
    const userId = await this.redis.get(`pw_reset:${hash}`);
    if (!userId) throw new BadRequestException('Invalid or expired reset token');

    await this.redis.del(`pw_reset:${hash}`);
    const passwordHash = await bcrypt.hash(dto.newPassword, this.bcryptCost);
    await this.prisma.user.update({
      where: { id: userId },
      data: { passwordHash, failedLogins: 0, lockedUntil: null },
    });

    return { message: 'Password reset successfully.' };
  }

  // ── Me ─────────────────────────────────────────────────────────────────────

  async me(userId: string) {
    return this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        fullName: true,
        role: true,
        language: true,
        theme: true,
        createdAt: true,
      },
    });
  }

  // ── Helpers ────────────────────────────────────────────────────────────────

  private issueTokens(userId: string, email: string, role: Role, res: Response) {
    const accessPayload: TokenPayload = { sub: userId, email, role };
    const accessToken = this.jwt.sign(accessPayload, {
      secret: process.env.JWT_SECRET,
      expiresIn: this.parseDurationToSeconds(process.env.JWT_ACCESS_EXPIRES_IN ?? '15m'),
    });

    const jti = crypto.randomUUID();
    const refreshToken = this.jwt.sign(
      { sub: userId, jti },
      {
        secret: process.env.JWT_REFRESH_SECRET,
        expiresIn: this.refreshTtlSec,
      },
    );

    res.cookie(REFRESH_COOKIE, refreshToken, {
      httpOnly: true,
      secure: process.env.COOKIE_SECURE === 'true',
      sameSite: 'strict',
      path: '/api/auth',
      maxAge: this.refreshTtlSec * 1000,
    });

    return { accessToken };
  }

  private parseDurationToSeconds(duration: string): number {
    const match = duration.match(/^(\d+)([smhd])$/);
    if (!match) return 7 * 24 * 3600;
    const value = Number(match[1]);
    const unit = match[2];
    const multipliers: Record<string, number> = { s: 1, m: 60, h: 3600, d: 86400 };
    return value * (multipliers[unit] ?? 86400);
  }
}
