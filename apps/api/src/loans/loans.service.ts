import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, LoanStatus, Role } from '@prisma/client';
import { EmailService } from '../email/email.service';
import { PrismaService } from '../prisma/prisma.service';
import { SettingsService } from '../settings/settings.service';
import type { AuthUser } from '../auth/decorators/current-user.decorator';
import { CreateLoanDto } from './dto/create-loan.dto';
import { ListLoansQueryDto } from './dto/list-loans-query.dto';
import { ListMyLoansQueryDto } from './dto/list-my-loans-query.dto';

const LOAN_SELECT = {
  id: true,
  userId: true,
  bookId: true,
  checkedOutAt: true,
  dueAt: true,
  returnedAt: true,
  renewedCount: true,
  status: true,
  createdAt: true,
  updatedAt: true,
  book: { select: { id: true, isbn: true, title: true, authors: true } },
  user: { select: { id: true, email: true, fullName: true } },
} satisfies Prisma.LoanSelect;

@Injectable()
export class LoansService {
  constructor(
    private prisma: PrismaService,
    private settings: SettingsService,
    private email: EmailService,
  ) {}

  // ── Create (checkout) ──────────────────────────────────────────────────────

  async create(dto: CreateLoanDto) {
    const [loanPeriodDays, maxBooks] = await Promise.all([
      this.settings.getNumber('loan_period_days', 14),
      this.settings.getNumber('max_books_per_user', 5),
    ]);

    const user = await this.prisma.user.findUnique({ where: { id: dto.userId } });
    if (!user) throw new NotFoundException(`User ${dto.userId} not found`);
    if (!user.isActive) throw new ForbiddenException('User account is inactive');

    const activeLoans = await this.prisma.loan.count({
      where: { userId: dto.userId, status: { in: [LoanStatus.ACTIVE, LoanStatus.OVERDUE] } },
    });
    if (activeLoans >= maxBooks) {
      throw new ConflictException(`User has reached the maximum of ${maxBooks} active loans`);
    }

    const checkedOutAt = new Date();
    const dueAt = dto.dueAt
      ? new Date(dto.dueAt)
      : new Date(checkedOutAt.getTime() + loanPeriodDays * 86400_000);

    try {
      return await this.prisma.$transaction(async (tx) => {
        // Conditional decrement — throws P2025 if availableCopies === 0
        await tx.book.update({
          where: { id: dto.bookId, availableCopies: { gt: 0 } },
          data: { availableCopies: { decrement: 1 } },
        });

        return tx.loan.create({
          data: { userId: dto.userId, bookId: dto.bookId, checkedOutAt, dueAt },
          select: LOAN_SELECT,
        });
      });
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2025') {
        throw new ConflictException('No copies available');
      }
      throw err;
    }
  }

  // ── Return ─────────────────────────────────────────────────────────────────

  async return(id: string) {
    const loan = await this.findLoanOrFail(id);
    if (loan.status === LoanStatus.RETURNED) {
      throw new BadRequestException('Loan is already returned');
    }
    if (loan.status !== LoanStatus.ACTIVE && loan.status !== LoanStatus.OVERDUE) {
      throw new BadRequestException('Only ACTIVE or OVERDUE loans can be returned');
    }

    return this.prisma.$transaction(async (tx) => {
      const returned = await tx.loan.update({
        where: { id },
        data: { returnedAt: new Date(), status: LoanStatus.RETURNED },
        select: LOAN_SELECT,
      });

      await tx.book.update({
        where: { id: loan.bookId },
        data: { availableCopies: { increment: 1 } },
      });

      // Promote oldest PENDING reservation to READY
      const nextReservation = await tx.reservation.findFirst({
        where: { bookId: loan.bookId, status: 'PENDING' },
        orderBy: { createdAt: 'asc' },
        include: { user: { select: { email: true } } },
      });
      if (nextReservation) {
        await tx.reservation.update({
          where: { id: nextReservation.id },
          data: { status: 'READY', readyAt: new Date() },
        });
        this.email.sendReservationReady(nextReservation.user.email, returned.book.title);
      }

      return returned;
    });
  }

  // ── Renew ──────────────────────────────────────────────────────────────────

  async renew(id: string, caller: AuthUser) {
    const loan = await this.findLoanOrFail(id);

    // Only the loan owner or staff can renew
    if (caller.role === Role.STUDENT && loan.userId !== caller.id) {
      throw new ForbiddenException('You can only renew your own loans');
    }

    if (loan.status !== LoanStatus.ACTIVE) {
      throw new BadRequestException('Only ACTIVE loans can be renewed');
    }

    const maxRenewals = await this.settings.getNumber('max_renewals', 1);
    if (loan.renewedCount >= maxRenewals) {
      throw new ConflictException(`Maximum renewals (${maxRenewals}) already reached`);
    }

    const pendingReservations = await this.prisma.reservation.count({
      where: { bookId: loan.bookId, status: 'PENDING' },
    });
    if (pendingReservations > 0) {
      throw new ConflictException('Cannot renew — other readers are waiting for this book');
    }

    const loanPeriodDays = await this.settings.getNumber('loan_period_days', 14);
    const newDueAt = new Date(loan.dueAt.getTime() + loanPeriodDays * 86400_000);

    return this.prisma.loan.update({
      where: { id },
      data: { dueAt: newDueAt, renewedCount: { increment: 1 } },
      select: LOAN_SELECT,
    });
  }

  // ── List (staff) ───────────────────────────────────────────────────────────

  async findAll(query: ListLoansQueryDto) {
    const { userId, bookId, status, overdue, page = 1, pageSize = 20 } = query;
    const skip = (page - 1) * pageSize;
    const where: Prisma.LoanWhereInput = {};
    if (userId) where.userId = userId;
    if (bookId) where.bookId = bookId;
    if (status) where.status = status;
    if (overdue === true) {
      where.status = LoanStatus.OVERDUE;
    }

    const [data, total] = await Promise.all([
      this.prisma.loan.findMany({
        where,
        select: LOAN_SELECT,
        orderBy: { createdAt: 'desc' },
        skip,
        take: pageSize,
      }),
      this.prisma.loan.count({ where }),
    ]);
    return { data, meta: { total, page, pageSize, totalPages: Math.ceil(total / pageSize) } };
  }

  // ── List (my loans) ────────────────────────────────────────────────────────

  async findMine(userId: string, query: ListMyLoansQueryDto) {
    const { status, active, page = 1, pageSize = 20 } = query;
    const skip = (page - 1) * pageSize;
    const where: Prisma.LoanWhereInput = { userId };
    if (status) where.status = status;
    if (active === true) where.status = { in: [LoanStatus.ACTIVE, LoanStatus.OVERDUE] };
    if (active === false) where.status = LoanStatus.RETURNED;

    const [data, total] = await Promise.all([
      this.prisma.loan.findMany({
        where,
        select: LOAN_SELECT,
        orderBy: { createdAt: 'desc' },
        skip,
        take: pageSize,
      }),
      this.prisma.loan.count({ where }),
    ]);
    return { data, meta: { total, page, pageSize, totalPages: Math.ceil(total / pageSize) } };
  }

  // ── Single ─────────────────────────────────────────────────────────────────

  async findOne(id: string, caller: AuthUser) {
    const loan = await this.prisma.loan.findUnique({ where: { id }, select: LOAN_SELECT });
    if (!loan) throw new NotFoundException(`Loan ${id} not found`);
    if (caller.role === Role.STUDENT && loan.userId !== caller.id) {
      throw new ForbiddenException('Access denied');
    }
    return loan;
  }

  // ── Internal helpers ───────────────────────────────────────────────────────

  private async findLoanOrFail(id: string) {
    const loan = await this.prisma.loan.findUnique({
      where: { id },
      include: { book: { select: { id: true, title: true } } },
    });
    if (!loan) throw new NotFoundException(`Loan ${id} not found`);
    return loan;
  }
}
