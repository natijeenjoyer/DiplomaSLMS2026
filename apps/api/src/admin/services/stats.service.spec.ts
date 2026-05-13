import { LoanStatus } from '@prisma/client';
import { StatsService } from './stats.service';

// ── Mock factory ───────────────────────────────────────────────────────────────

const makePrisma = (
  overrides: {
    transactionResults?: number[];
    dailyRows?: { date: Date; count: bigint }[];
    categoryRows?: { categoryId: string; name: string; loanCount: bigint }[];
  } = {},
) => {
  const { transactionResults = [0, 0, 0, 0, 0], dailyRows = [], categoryRows = [] } = overrides;

  return {
    $transaction: jest.fn().mockResolvedValue(transactionResults),
    $queryRaw: jest.fn().mockResolvedValueOnce(dailyRows).mockResolvedValueOnce(categoryRows),
    book: { count: jest.fn() },
    user: { count: jest.fn() },
    loan: { count: jest.fn() },
    reservation: { count: jest.fn() },
  };
};

// ── Tests ──────────────────────────────────────────────────────────────────────

describe('StatsService.getStats', () => {
  it('returns all-zero scalars and empty arrays when DB is empty', async () => {
    const prisma = makePrisma();
    const svc = new StatsService(prisma as never);

    const result = await svc.getStats();

    expect(result.totalBooks).toBe(0);
    expect(result.totalUsers).toBe(0);
    expect(result.activeLoans).toBe(0);
    expect(result.overdueLoans).toBe(0);
    expect(result.totalReservations).toBe(0);
    expect(result.dailyCheckouts).toEqual([]);
    expect(result.topCategories).toEqual([]);
  });

  it('maps counts and bigints correctly from small fixture', async () => {
    const date = new Date('2026-05-01');
    const prisma = makePrisma({
      transactionResults: [10, 5, 3, 1, 2],
      dailyRows: [{ date, count: BigInt(4) }],
      categoryRows: [
        { categoryId: 'cat-1', name: 'Fiction', loanCount: BigInt(12) },
        { categoryId: 'cat-2', name: 'Science', loanCount: BigInt(7) },
      ],
    });
    const svc = new StatsService(prisma as never);

    const result = await svc.getStats();

    expect(result.totalBooks).toBe(10);
    expect(result.totalUsers).toBe(5);
    expect(result.activeLoans).toBe(3);
    expect(result.overdueLoans).toBe(1);
    expect(result.totalReservations).toBe(2);

    expect(result.dailyCheckouts).toHaveLength(1);
    expect(result.dailyCheckouts[0].count).toBe(4);
    expect(typeof result.dailyCheckouts[0].count).toBe('number');

    expect(result.topCategories).toHaveLength(2);
    expect(result.topCategories[0]).toEqual({
      categoryId: 'cat-1',
      name: 'Fiction',
      loanCount: 12,
    });
    expect(typeof result.topCategories[0].loanCount).toBe('number');
  });

  it('passes correct LoanStatus filters to $transaction', async () => {
    const prisma = makePrisma();
    const svc = new StatsService(prisma as never);

    await svc.getStats();

    // $transaction receives the array of Prisma promises — verify count calls were set up
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    // The 3rd and 4th entries are active/overdue counts — verify the count methods were invoked
    expect(prisma.loan.count).toHaveBeenCalledWith({ where: { status: LoanStatus.ACTIVE } });
    expect(prisma.loan.count).toHaveBeenCalledWith({ where: { status: LoanStatus.OVERDUE } });
  });
});
