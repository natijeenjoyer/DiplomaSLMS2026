import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { DataTable, type DataTableColumn } from '@/components/ui/data-table';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';
import type { AdminUser } from '@/types/admin';
import type { PaginatedResponse } from '@/types/reader';

export function ReadersPage() {
  const { t } = useTranslation('librarian');
  const [page, setPage] = useState(1);

  const { data, isLoading } = useQuery<PaginatedResponse<AdminUser>>({
    queryKey: ['admin-users', 'readers', page],
    queryFn: () =>
      api
        .get(`/api/admin/users?role=STUDENT&pageSize=20&page=${page}`)
        .then((r) => r.data as PaginatedResponse<AdminUser>),
  });

  const columns: DataTableColumn<AdminUser>[] = [
    {
      header: t('readers.name'),
      cell: (row) => <span className="font-medium text-sm text-fg">{row.fullName}</span>,
    },
    {
      header: t('readers.email'),
      cell: (row) => <span className="text-sm text-muted-fg">{row.email}</span>,
    },
    {
      header: t('readers.status'),
      cell: (row) => (
        <span className={cn(
          'inline-flex rounded-full px-2 py-0.5 text-xs font-medium',
          row.isActive
            ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400'
            : 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400',
        )}>
          {row.isActive ? t('readers.active') : t('readers.inactive')}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-fg">{t('readers.title')}</h1>
      <DataTable
        columns={columns}
        data={data?.data ?? []}
        isLoading={isLoading}
        emptyMessage={t('readers.empty')}
        meta={data?.meta}
        onPageChange={setPage}
        prevLabel="←"
        nextLabel="→"
      />
    </div>
  );
}
