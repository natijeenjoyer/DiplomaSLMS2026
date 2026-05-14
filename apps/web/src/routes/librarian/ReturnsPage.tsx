import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { DataTable, type DataTableColumn } from '@/components/ui/data-table';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api';
import { formatDate } from '@/lib/intl';
import { cn } from '@/lib/utils';
import type { Language } from '@/stores/language.store';
import type { Loan, PaginatedResponse } from '@/types/reader';

export function ReturnsPage() {
  const { t, i18n } = useTranslation('librarian');
  const qc = useQueryClient();
  const [page, setPage] = useState(1);

  const { data, isLoading } = useQuery<PaginatedResponse<Loan>>({
    queryKey: ['loans', 'librarian-active', page],
    queryFn: () =>
      api
        .get(`/api/loans?status=ACTIVE&pageSize=20&page=${page}`)
        .then((r) => r.data as PaginatedResponse<Loan>),
  });

  const returnMutation = useMutation({
    mutationFn: (id: string) => api.patch(`/api/loans/${id}/return`),
    onSuccess: () => {
      toast.success(t('returns.success'));
      void qc.invalidateQueries({ queryKey: ['loans'] });
    },
    onError: () => toast.error(t('returns.error')),
  });

  const columns: DataTableColumn<Loan>[] = [
    {
      header: t('returns.borrower'),
      cell: (row) => (
        <div>
          <p className="font-medium text-fg text-sm">{row.user?.fullName ?? '—'}</p>
          <p className="text-xs text-muted-fg">{row.user?.email ?? ''}</p>
        </div>
      ),
    },
    {
      header: t('returns.book'),
      cell: (row) => <span className="text-sm">{row.book.title}</span>,
    },
    {
      header: t('returns.dueDate'),
      cell: (row) => (
        <span className={cn('text-sm', new Date(row.dueAt) < new Date() ? 'text-red-500 font-medium' : '')}>
          {formatDate(row.dueAt, i18n.language as Language)}
        </span>
      ),
    },
    {
      header: t('returns.status'),
      cell: (row) => (
        <span className={cn(
          'inline-flex rounded-full px-2 py-0.5 text-xs font-medium',
          row.status === 'OVERDUE'
            ? 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400'
            : 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400',
        )}>
          {t(`status.${row.status}`)}
        </span>
      ),
    },
    {
      header: '',
      cell: (row) => (
        <Button
          size="sm"
          variant="outline"
          onClick={() => returnMutation.mutate(row.id)}
          disabled={returnMutation.isPending}
        >
          {t('returns.returnAction')}
        </Button>
      ),
      className: 'w-24 text-right',
    },
  ];

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-fg">{t('returns.title')}</h1>
      <DataTable
        columns={columns}
        data={data?.data ?? []}
        isLoading={isLoading}
        emptyMessage={t('returns.empty')}
        meta={data?.meta}
        onPageChange={setPage}
        prevLabel="←"
        nextLabel="→"
      />
    </div>
  );
}
