import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { DataTable, type DataTableColumn } from '@/components/ui/data-table';
import { api } from '@/lib/api';
import { formatDate } from '@/lib/intl';
import { useLanguageStore, type Language } from '@/stores/language.store';
import type { Loan, PaginatedResponse } from '@/types/reader';

export function MyHistoryPage() {
  const { t, i18n } = useTranslation('reader');
  const { lang: storeLang } = useLanguageStore();
  const displayLang = storeLang ?? ((i18n.language as Language) ?? 'en');
  const [page, setPage] = useState(1);

  const { data, isLoading } = useQuery({
    queryKey: ['loans', 'me', { active: false, page }],
    queryFn: async () => {
      const { data } = await api.get<PaginatedResponse<Loan>>('/api/loans/me', {
        params: { active: false, page, pageSize: 20 },
      });
      return data;
    },
  });

  const columns: DataTableColumn<Loan>[] = [
    {
      header: t('history.columns.book'),
      cell: (row) => (
        <Link to={`/books/${row.book.id}`} className="font-medium text-fg hover:text-primary transition-colors">
          {row.book.title}
        </Link>
      ),
    },
    {
      header: t('history.columns.checkedOut'),
      cell: (row) => formatDate(row.checkedOutAt, displayLang),
      className: 'whitespace-nowrap',
    },
    {
      header: t('history.columns.returned'),
      cell: (row) => (row.returnedAt ? formatDate(row.returnedAt, displayLang) : '—'),
      className: 'whitespace-nowrap',
    },
    {
      header: t('history.columns.status'),
      cell: (row) => (
        <Badge variant="secondary">{t(`loans.status.${row.status}`)}</Badge>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-fg">{t('history.title')}</h1>
      <DataTable
        columns={columns}
        data={data?.data ?? []}
        isLoading={isLoading}
        emptyMessage={t('history.empty')}
        meta={data?.meta}
        onPageChange={setPage}
        prevLabel={t('table.previous')}
        nextLabel={t('table.next')}
      />
    </div>
  );
}
