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
import { useLanguageStore, type Language } from '@/stores/language.store';
import type { PaginatedResponse, Reservation } from '@/types/reader';

const STATUS_VARIANT: Record<string, 'default' | 'success' | 'secondary' | 'warning'> = {
  PENDING: 'warning',
  READY: 'success',
  FULFILLED: 'secondary',
  CANCELLED: 'secondary',
};

export function MyReservationsPage() {
  const { t, i18n } = useTranslation('reader');
  const { lang: storeLang } = useLanguageStore();
  const displayLang = storeLang ?? ((i18n.language as Language) ?? 'en');
  const qc = useQueryClient();
  const [page, setPage] = useState(1);

  const { data, isLoading } = useQuery({
    queryKey: ['reservations', 'me', { page }],
    queryFn: async () => {
      const { data } = await api.get<PaginatedResponse<Reservation>>('/api/reservations/me', {
        params: { page, pageSize: 20 },
      });
      return data;
    },
  });

  const cancelMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/api/reservations/${id}`),
    onSuccess: () => {
      toast.success(t('reservations.cancelSuccess'));
      void qc.invalidateQueries({ queryKey: ['reservations', 'me'] });
    },
    onError: (err) => {
      if (axios.isAxiosError(err) && err.response?.data?.message) {
        toast.error(err.response.data.message as string);
      } else {
        toast.error(t('reservations.cancelError'));
      }
    },
  });

  const columns: DataTableColumn<Reservation>[] = [
    {
      header: t('reservations.columns.book'),
      cell: (row) => (
        <Link to={`/books/${row.book.id}`} className="font-medium text-fg hover:text-primary transition-colors">
          {row.book.title}
        </Link>
      ),
    },
    {
      header: t('reservations.columns.position'),
      cell: (row) =>
        row.position !== null ? (
          <span className="font-mono text-sm">#{row.position}</span>
        ) : (
          '—'
        ),
      className: 'text-center',
    },
    {
      header: t('reservations.columns.status'),
      cell: (row) => (
        <Badge variant={STATUS_VARIANT[row.status] ?? 'secondary'}>
          {t(`reservations.status.${row.status}`)}
        </Badge>
      ),
    },
    {
      header: t('reservations.columns.date'),
      cell: (row) => formatDate(row.createdAt, displayLang),
      className: 'whitespace-nowrap',
    },
    {
      header: t('reservations.columns.actions'),
      cell: (row) =>
        row.status === 'PENDING' || row.status === 'READY' ? (
          <Button
            size="sm"
            variant="outline"
            disabled={cancelMutation.isPending}
            onClick={() => cancelMutation.mutate(row.id)}
          >
            {t('reservations.cancel')}
          </Button>
        ) : null,
    },
  ];

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-fg">{t('reservations.title')}</h1>
      <DataTable
        columns={columns}
        data={data?.data ?? []}
        isLoading={isLoading}
        emptyMessage={t('reservations.empty')}
        meta={data?.meta}
        onPageChange={setPage}
        prevLabel={t('table.previous')}
        nextLabel={t('table.next')}
      />
    </div>
  );
}
