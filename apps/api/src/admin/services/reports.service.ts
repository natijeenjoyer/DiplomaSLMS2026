import { Injectable, PayloadTooLargeException } from '@nestjs/common';
import type { Response } from 'express';
import * as Papa from 'papaparse';
import { PrismaService } from '../../prisma/prisma.service';

const ROW_LIMIT = 50_000;
const today = () => new Date().toISOString().slice(0, 10);

@Injectable()
export class ReportsService {
  constructor(private prisma: PrismaService) {}

  async exportLoans(res: Response, filters: { userId?: string; bookId?: string; status?: string }) {
    const where: Record<string, unknown> = {};
    if (filters.userId) where['userId'] = filters.userId;
    if (filters.bookId) where['bookId'] = filters.bookId;
    if (filters.status) where['status'] = filters.status;

    const count = await this.prisma.loan.count({ where });
    if (count > ROW_LIMIT)
      throw new PayloadTooLargeException('Too many rows — narrow your filters');

    const rows = await this.prisma.loan.findMany({
      where,
      select: {
        id: true,
        userId: true,
        bookId: true,
        checkedOutAt: true,
        dueAt: true,
        returnedAt: true,
        renewedCount: true,
        status: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    this.sendCsv(res, rows, `loans-${today()}.csv`);
  }

  async exportFines(res: Response, filters: { userId?: string; status?: string }) {
    const where: Record<string, unknown> = {};
    if (filters.userId) where['userId'] = filters.userId;
    if (filters.status) where['status'] = filters.status;

    const count = await this.prisma.fine.count({ where });
    if (count > ROW_LIMIT)
      throw new PayloadTooLargeException('Too many rows — narrow your filters');

    const rows = await this.prisma.fine.findMany({
      where,
      select: {
        id: true,
        loanId: true,
        userId: true,
        amount: true,
        currency: true,
        status: true,
        paidAt: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    this.sendCsv(res, rows, `fines-${today()}.csv`);
  }

  async exportPopularBooks(res: Response) {
    const count = await this.prisma.book.count();
    if (count > ROW_LIMIT)
      throw new PayloadTooLargeException('Too many rows — narrow your filters');

    const rows = await this.prisma.$queryRaw<
      { id: string; isbn: string; title: string; loanCount: bigint }[]
    >`
      SELECT b.id, b.isbn, b.title, COUNT(l.id) AS "loanCount"
      FROM books b
      LEFT JOIN loans l ON l."bookId" = b.id
      GROUP BY b.id, b.isbn, b.title
      ORDER BY "loanCount" DESC
    `;

    const mapped = rows.map((r) => ({ ...r, loanCount: Number(r.loanCount) }));
    this.sendCsv(res, mapped, `popular-books-${today()}.csv`);
  }

  private sendCsv(res: Response, rows: unknown[], filename: string): void {
    const csv = Papa.unparse(rows as object[]);
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(csv);
  }
}
