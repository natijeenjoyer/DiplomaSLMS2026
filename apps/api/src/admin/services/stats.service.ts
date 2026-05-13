import { Injectable } from '@nestjs/common';
import { LoanStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

interface DailyRow {
  date: Date;
  count: bigint;
}
interface CategoryRow {
  categoryId: string;
  name: string;
  loanCount: bigint;
}

@Injectable()
export class StatsService {
  constructor(private prisma: PrismaService) {}

  async getStats() {
    const thirtyDaysAgo = new Date(Date.now() - 30 * 86400_000);

    const [totalBooks, totalUsers, activeLoans, overdueLoans, totalReservations] =
      await this.prisma.$transaction([
        this.prisma.book.count(),
        this.prisma.user.count(),
        this.prisma.loan.count({ where: { status: LoanStatus.ACTIVE } }),
        this.prisma.loan.count({ where: { status: LoanStatus.OVERDUE } }),
        this.prisma.reservation.count({ where: { status: 'PENDING' } }),
      ]);

    const dailyRows = await this.prisma.$queryRaw<DailyRow[]>`
      SELECT DATE("checkedOutAt") AS date, COUNT(*) AS count
      FROM loans
      WHERE "checkedOutAt" >= ${thirtyDaysAgo}
      GROUP BY DATE("checkedOutAt")
      ORDER BY date ASC
    `;

    const categoryRows = await this.prisma.$queryRaw<CategoryRow[]>`
      SELECT b."categoryId", c."nameEn" AS name, COUNT(l.id) AS "loanCount"
      FROM loans l
      JOIN books b ON l."bookId" = b.id
      JOIN categories c ON b."categoryId" = c.id
      GROUP BY b."categoryId", c."nameEn"
      ORDER BY "loanCount" DESC
      LIMIT 5
    `;

    return {
      totalBooks,
      totalUsers,
      activeLoans,
      overdueLoans,
      totalReservations,
      dailyCheckouts: dailyRows.map((r) => ({
        date: r.date instanceof Date ? r.date.toISOString().slice(0, 10) : String(r.date),
        count: Number(r.count),
      })),
      topCategories: categoryRows.map((r) => ({
        categoryId: r.categoryId,
        name: r.name,
        loanCount: Number(r.loanCount),
      })),
    };
  }
}
