import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { DataTable, type DataTableColumn } from '@/components/ui/data-table';
import { api } from '@/lib/api';
import { formatDate } from '@/lib/intl';
import { useLanguageStore, type Language } from '@/stores/language.store';
import type { AuditLog } from '@/types/admin';
import type { PaginatedResponse } from '@/types/reader';

const KNOWN_ENTITIES = ['book', 'user', 'loan', 'reservation', 'fine', 'setting'];

export function AdminAuditPage() {
  const { t, i18n } = useTranslation('admin');
  const { lang: storeLang } = useLanguageStore();
  const displayLang = storeLang ?? ((i18n.language as Language) ?? 'en');

  const [entity, setEntity] = useState('');
  const [page, setPage] = useState(1);

  const { data, isLoading } = useQuery({
    queryKey: ['admin', 'audit', { entity, page }],
    queryFn: async () => {
      const params: Record<string, string | number> = { page, pageSize: 25 };
      if (entity) params.entity = entity;
      const { data } = await api.get<PaginatedResponse<AuditLog>>('/api/admin/audit-log', { params });
      return data;
    },
  });

  const columns: DataTableColumn<AuditLog>[] = [
    {
      header: t('audit.columns.actor'),
      cell: (row) => (
        <span className="font-mono text-xs text-muted-fg">
          {row.actorId ? row.actorId.slice(0, 8) + '…' : '—'}
        </span>
      ),
    },
    {
      header: t('audit.columns.action'),
      cell: (row) => <span className="font-medium text-fg text-sm">{row.action}</span>,
    },
    {
      header: t('audit.columns.entity'),
      cell: (row) => (
        <span className="inline-flex items-center rounded px-1.5 py-0.5 text-xs font-medium bg-muted text-muted-fg">
          {row.entity}
        </span>
      ),
    },
    {
      header: t('audit.columns.entityId'),
      cell: (row) => (
        <span className="font-mono text-xs text-muted-fg">
          {row.entityId ? row.entityId.slice(0, 8) + '…' : '—'}
        </span>
      ),
    },
    {
      header: t('audit.columns.timestamp'),
      cell: (row) =>
        formatDate(row.createdAt, displayLang, {
          dateStyle: 'short',
          timeStyle: 'short',
        }),
      className: 'whitespace-nowrap text-sm text-muted-fg',
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h1 className="text-2xl font-bold text-fg">{t('audit.title')}</h1>
        <select
          value={entity}
          onChange={(e) => { setEntity(e.target.value); setPage(1); }}
          className="h-10 rounded-md border border-border bg-bg text-fg text-sm px-3 focus:outline-none focus:ring-2 focus:ring-primary"
        >
          <option value="">{t('audit.allEntities')}</option>
          {KNOWN_ENTITIES.map((e) => (
            <option key={e} value={e}>{e}</option>
          ))}
        </select>
      </div>

      <DataTable
        columns={columns}
        data={data?.data ?? []}
        isLoading={isLoading}
        skeletonRows={8}
        emptyMessage={t('audit.empty')}
        meta={data?.meta}
        onPageChange={setPage}
        prevLabel={t('table.previous')}
        nextLabel={t('table.next')}
      />
    </div>
  );
}
