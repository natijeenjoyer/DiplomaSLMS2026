import { useQuery } from '@tanstack/react-query';
import { AlertCircle, BookOpen, Clock } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { DataTable } from '@/components/ui/data-table';
import { api } from '@/lib/api';
import { formatDate } from '@/lib/intl';
import type { Language } from '@/stores/language.store';
import type { PaginatedResponse, Loan } from '@/types/reader';

function StatCard({ label, value, icon: Icon, accent }: {
  label: string;
  value: number | undefined;
  icon: typeof BookOpen;
  accent?: string;
}) {
  return (
    <div className="rounded-xl border border-border bg-card p-5 flex items-center gap-4">
      <div className={`p-3 rounded-lg ${accent ?? 'bg-primary/10'}`}>
        <Icon size={20} className={accent ? 'text-red-500' : 'text-primary'} />
      </div>
      <div>
        <p className="text-2xl font-bold text-fg">{value ?? '—'}</p>
        <p className="text-sm text-muted-fg">{label}</p>
      </div>
    </div>
  );
}

export function LibrarianDashboard() {
  const { t, i18n } = useTranslation('librarian');

  const { data: activeData } = useQuery<PaginatedResponse<Loan>>({
    queryKey: ['loans', 'active-count'],
    queryFn: () => api.get('/api/loans?status=ACTIVE&pageSize=1').then((r) => r.data as PaginatedResponse<Loan>),
  });

  const { data: overdueData } = useQuery<PaginatedResponse<Loan>>({
    queryKey: ['loans', 'overdue-count'],
    queryFn: () => api.get('/api/loans?overdue=true&pageSize=1').then((r) => r.data as PaginatedResponse<Loan>),
  });

  const { data: pendingData } = useQuery<{ meta: { total: number } }>({
    queryKey: ['reservations', 'pending-count'],
    queryFn: () => api.get('/api/reservations?status=PENDING&pageSize=1').then((r) => r.data as { meta: { total: number } }),
  });

  const { data: overdueList, isLoading: overdueLoading } = useQuery<PaginatedResponse<Loan>>({
    queryKey: ['loans', 'overdue-list'],
    queryFn: () => api.get('/api/loans?overdue=true&pageSize=10').then((r) => r.data as PaginatedResponse<Loan>),
  });

  const columns = [
    { header: t('returns.borrower'), cell: (row: Loan) => row.user?.fullName ?? row.userId },
    { header: t('returns.book'), cell: (row: Loan) => row.book.title },
    { header: t('returns.dueDate'), cell: (row: Loan) => formatDate(row.dueAt, i18n.language as Language) },
  ];

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-bold text-fg">{t('overview.title')}</h1>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          label={t('overview.activeLoans')}
          value={activeData?.meta.total}
          icon={BookOpen}
        />
        <StatCard
          label={t('overview.overdueLoans')}
          value={overdueData?.meta.total}
          icon={AlertCircle}
          accent="bg-red-500/10"
        />
        <StatCard
          label={t('overview.pendingReservations')}
          value={pendingData?.meta.total}
          icon={Clock}
        />
      </div>

      <div>
        <h2 className="text-lg font-semibold text-fg mb-4">{t('overview.recentOverdue')}</h2>
        <DataTable
          columns={columns}
          data={overdueList?.data ?? []}
          isLoading={overdueLoading}
          emptyMessage={t('returns.empty')}
        />
      </div>
    </div>
  );
}
