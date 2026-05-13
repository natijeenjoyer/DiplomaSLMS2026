import { Injectable, Logger } from '@nestjs/common';
import { FineStatus, LoanStatus, ReminderStage } from '@prisma/client';
import { EmailService } from '../email/email.service';
import { PrismaService } from '../prisma/prisma.service';
import { SettingsService } from '../settings/settings.service';

export interface DailyJobResult {
  overdueFlipped: number;
  finesUpserted: number;
  reminders: { dueSoon: number; dueToday: number; overdue: number };
  reservationsExpired: number;
  reservationsPromoted: number;
}

@Injectable()
export class JobsService {
  private readonly logger = new Logger(JobsService.name);

  constructor(
    private prisma: PrismaService,
    private settings: SettingsService,
    private email: EmailService,
  ) {}

  async runLoansDailyJob(): Promise<DailyJobResult> {
    const [fineRatePerDay, reservationTtlHours] = await Promise.all([
      this.settings.getNumber('fine_rate_per_day_kzt', 50),
      this.settings.getNumber('reservation_ready_ttl_hours', 48),
    ]);

    const now = new Date();

    // ── 1. Flip ACTIVE loans past dueAt to OVERDUE ─────────────────────────
    const { count: overdueFlipped } = await this.prisma.loan.updateMany({
      where: { status: LoanStatus.ACTIVE, dueAt: { lt: now }, returnedAt: null },
      data: { status: LoanStatus.OVERDUE },
    });

    // ── 2. Upsert fines for all overdue loans ──────────────────────────────
    const overdueLoans = await this.prisma.loan.findMany({
      where: { status: LoanStatus.OVERDUE, returnedAt: null },
      select: { id: true, userId: true, dueAt: true },
    });

    let finesUpserted = 0;
    for (const loan of overdueLoans) {
      const msOverdue = now.getTime() - loan.dueAt.getTime();
      const daysOverdue = Math.max(1, Math.ceil(msOverdue / 86400_000));
      const amount = daysOverdue * fineRatePerDay;

      const existing = await this.prisma.fine.findFirst({
        where: { loanId: loan.id, status: FineStatus.PENDING },
      });

      if (existing) {
        await this.prisma.fine.update({ where: { id: existing.id }, data: { amount } });
      } else {
        await this.prisma.fine.create({
          data: { loanId: loan.id, userId: loan.userId, amount, currency: 'KZT' },
        });
      }
      finesUpserted++;
    }

    // ── 3. Send reminders ──────────────────────────────────────────────────
    const reminders = { dueSoon: 0, dueToday: 0, overdue: 0 };

    const dayStart = new Date(now);
    dayStart.setHours(0, 0, 0, 0);
    const dayEnd = new Date(now);
    dayEnd.setHours(23, 59, 59, 999);
    const in1Day = new Date(now.getTime() + 86400_000);
    const in2Days = new Date(now.getTime() + 2 * 86400_000);

    // DUE_SOON: due between now+1d and now+2d, no reminder sent yet
    const dueSoonLoans = await this.prisma.loan.findMany({
      where: {
        status: { in: [LoanStatus.ACTIVE, LoanStatus.OVERDUE] },
        returnedAt: null,
        dueAt: { gte: in1Day, lte: in2Days },
        reminderStage: null,
      },
      include: { user: { select: { email: true } }, book: { select: { title: true } } },
    });
    for (const loan of dueSoonLoans) {
      this.email.sendLoanReminder(loan.user.email, loan.book.title, 'due_soon');
      await this.prisma.loan.update({
        where: { id: loan.id },
        data: { reminderStage: ReminderStage.DUE_SOON, reminderSentAt: now },
      });
      reminders.dueSoon++;
    }

    // DUE_TODAY: due today, stage is null or DUE_SOON
    const dueTodayLoans = await this.prisma.loan.findMany({
      where: {
        status: { in: [LoanStatus.ACTIVE, LoanStatus.OVERDUE] },
        returnedAt: null,
        dueAt: { gte: dayStart, lte: dayEnd },
        AND: [{ OR: [{ reminderStage: null }, { reminderStage: ReminderStage.DUE_SOON }] }],
      },
      include: { user: { select: { email: true } }, book: { select: { title: true } } },
    });
    for (const loan of dueTodayLoans) {
      this.email.sendLoanReminder(loan.user.email, loan.book.title, 'due_today');
      await this.prisma.loan.update({
        where: { id: loan.id },
        data: { reminderStage: ReminderStage.DUE_TODAY, reminderSentAt: now },
      });
      reminders.dueToday++;
    }

    // OVERDUE: past due, stage is not yet OVERDUE
    const overdueReminderLoans = await this.prisma.loan.findMany({
      where: {
        status: LoanStatus.OVERDUE,
        returnedAt: null,
        dueAt: { lt: now },
        reminderStage: { not: ReminderStage.OVERDUE },
      },
      include: { user: { select: { email: true } }, book: { select: { title: true } } },
    });
    for (const loan of overdueReminderLoans) {
      this.email.sendLoanReminder(loan.user.email, loan.book.title, 'overdue');
      await this.prisma.loan.update({
        where: { id: loan.id },
        data: { reminderStage: ReminderStage.OVERDUE, reminderSentAt: now },
      });
      reminders.overdue++;
    }

    // ── 4. Expire READY reservations past TTL, promote next PENDING ────────
    const ttlCutoff = new Date(now.getTime() - reservationTtlHours * 3600_000);
    const expiredReservations = await this.prisma.reservation.findMany({
      where: { status: 'READY', readyAt: { lt: ttlCutoff } },
      select: { id: true, bookId: true },
    });

    let reservationsExpired = 0;
    let reservationsPromoted = 0;

    for (const res of expiredReservations) {
      await this.prisma.$transaction(async (tx) => {
        await tx.reservation.update({
          where: { id: res.id },
          data: { status: 'EXPIRED' },
        });
        reservationsExpired++;

        // Promote next PENDING reservation for this book
        const next = await tx.reservation.findFirst({
          where: { bookId: res.bookId, status: 'PENDING' },
          orderBy: { createdAt: 'asc' },
          include: { user: { select: { email: true } } },
        });
        if (next) {
          const book = await tx.book.findUnique({
            where: { id: res.bookId },
            select: { title: true },
          });
          await tx.reservation.update({
            where: { id: next.id },
            data: { status: 'READY', readyAt: now },
          });
          if (book) this.email.sendReservationReady(next.user.email, book.title);
          reservationsPromoted++;
        }
      });
    }

    const result: DailyJobResult = {
      overdueFlipped,
      finesUpserted,
      reminders,
      reservationsExpired,
      reservationsPromoted,
    };

    this.logger.log(`Daily job complete: ${JSON.stringify(result)}`);
    return result;
  }

  /** Called from the daily processor — identical logic, different invocation path. */
  async runScheduled(): Promise<void> {
    await this.runLoansDailyJob();
  }
}
