import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { DataTable, type DataTableColumn } from '@/components/ui/data-table';
import { api } from '@/lib/api';
import { formatCurrency, formatDate } from '@/lib/intl';
import { useLanguageStore, type Language } from '@/stores/language.store';
import type { Fine, PaginatedResponse } from '@/types/reader';

const STATUS_VARIANT: Record<string, 'destructive' | 'success' | 'secondary'> = {
  PENDING: 'destructive',
  PAID: 'success',
  WAIVED: 'secondary',
};

export function MyFinesPage() {
  const { t, i18n } = useTranslation('reader');
  const { lang: storeLang } = useLanguageStore();
  const displayLang = storeLang ?? ((i18n.language as Language) ?? 'en');
  const [page, setPage] = useState(1);

  const { data, isLoading } = useQuery({
    queryKey: ['fines', 'me', { page }],
    queryFn: async () => {
      const { data } = await api.get<PaginatedResponse<Fine>>('/api/fines/me', {
        params: { page, pageSize: 20 },
      });
      return data;
    },
  });

  const columns: DataTableColumn<Fine>[] = [
    {
      header: t('fines.columns.book'),
      cell: (row) => (
        <Link
          to={`/books/${row.loan.book.id}`}
          className="font-medium text-fg hover:text-primary transition-colors"
        >
          {row.loan.book.title}
        </Link>
      ),
    },
    {
      header: t('fines.columns.amount'),
      cell: (row) => (
        <span className={row.status === 'PENDING' ? 'font-semibold text-red-600 dark:text-red-400' : ''}>
          {formatCurrency(row.amount, displayLang, row.currency)}
        </span>
      ),
      className: 'whitespace-nowrap',
    },
    {
      header: t('fines.columns.status'),
      cell: (row) => (
        <Badge variant={STATUS_VARIANT[row.status] ?? 'secondary'}>
          {t(`fines.status.${row.status}`)}
        </Badge>
      ),
    },
    {
      header: t('fines.columns.dueDate'),
      cell: (row) => formatDate(row.loan.dueAt, displayLang),
      className: 'whitespace-nowrap',
    },
    {
      header: t('fines.columns.createdAt'),
      cell: (row) => formatDate(row.createdAt, displayLang),
      className: 'whitespace-nowrap',
    },
  ];

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-fg">{t('fines.title')}</h1>
      <DataTable
        columns={columns}
        data={data?.data ?? []}
        isLoading={isLoading}
        emptyMessage={t('fines.empty')}
        meta={data?.meta}
        onPageChange={setPage}
        prevLabel={t('table.previous')}
        nextLabel={t('table.next')}
      />
    </div>
  );
}
