import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import axios from 'axios';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { DataTable, type DataTableColumn } from '@/components/ui/data-table';
import { api } from '@/lib/api';
import { formatDate } from '@/lib/intl';
import type { Language } from '@/stores/language.store';
import { useLanguageStore } from '@/stores/language.store';
import type { Loan, PaginatedResponse } from '@/types/reader';

const STATUS_VARIANT: Record<string, 'success' | 'destructive' | 'secondary'> = {
  ACTIVE: 'success',
  OVERDUE: 'destructive',
  RETURNED: 'secondary',
};

export function MyLoansPage() {
  const { t, i18n } = useTranslation('reader');
  const lang = (i18n.language as Language) ?? 'en';
  const { lang: storeLang } = useLanguageStore();
  const displayLang = storeLang ?? lang;
  const qc = useQueryClient();
  const [page, setPage] = useState(1);

  const { data, isLoading } = useQuery({
    queryKey: ['loans', 'me', { active: true, page }],
    queryFn: async () => {
      const { data } = await api.get<PaginatedResponse<Loan>>('/api/loans/me', {
        params: { active: true, page, pageSize: 20 },
      });
      return data;
    },
  });

  const renewMutation = useMutation({
    mutationFn: (loanId: string) => api.patch(`/api/loans/${loanId}/renew`),
    onSuccess: () => {
      toast.success(t('loans.renewSuccess'));
      void qc.invalidateQueries({ queryKey: ['loans', 'me'] });
    },
    onError: (err) => {
      if (axios.isAxiosError(err) && err.response?.status === 409) {
        toast.error(t('loans.renewBlocked'));
      } else {
        toast.error(t('loans.renewError'));
      }
    },
  });

  const columns: DataTableColumn<Loan>[] = [
    {
      header: t('loans.columns.book'),
      cell: (row) => (
        <Link to={`/books/${row.book.id}`} className="font-medium text-fg hover:text-primary transition-colors">
          {row.book.title}
        </Link>
      ),
    },
    {
      header: t('loans.columns.checkedOut'),
      cell: (row) => formatDate(row.checkedOutAt, displayLang),
      className: 'whitespace-nowrap',
    },
    {
      header: t('loans.columns.due'),
      cell: (row) => (
        <span className={row.status === 'OVERDUE' ? 'text-red-600 dark:text-red-400 font-medium' : ''}>
          {formatDate(row.dueAt, displayLang)}
        </span>
      ),
      className: 'whitespace-nowrap',
    },
    {
      header: t('loans.columns.status'),
      cell: (row) => (
        <Badge variant={STATUS_VARIANT[row.status] ?? 'secondary'}>
          {t(`loans.status.${row.status}`)}
        </Badge>
      ),
    },
    {
      header: t('loans.columns.renews'),
      cell: (row) => row.renewedCount,
      className: 'text-center',
    },
    {
      header: t('loans.columns.actions'),
      cell: (row) =>
        row.status !== 'RETURNED' ? (
          <Button
            size="sm"
            variant="outline"
            disabled={renewMutation.isPending}
            onClick={() => renewMutation.mutate(row.id)}
          >
            {t('loans.renew')}
          </Button>
        ) : null,
    },
  ];

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-fg">{t('loans.title')}</h1>
      <DataTable
        columns={columns}
        data={data?.data ?? []}
        isLoading={isLoading}
        emptyMessage={t('loans.empty')}
        meta={data?.meta}
        onPageChange={setPage}
        prevLabel={t('table.previous')}
        nextLabel={t('table.next')}
      />
    </div>
  );
}
