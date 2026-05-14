import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Search } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { DataTable, type DataTableColumn } from '@/components/ui/data-table';
import { Input } from '@/components/ui/input';
import { api } from '@/lib/api';
import { formatDate } from '@/lib/intl';
import { useLanguageStore, type Language } from '@/stores/language.store';
import type { AdminUser } from '@/types/admin';
import type { PaginatedResponse } from '@/types/reader';

const ROLE_VARIANT: Record<string, 'default' | 'secondary' | 'warning'> = {
  ADMIN: 'default',
  LIBRARIAN: 'warning',
  STUDENT: 'secondary',
};

export function AdminUsersPage() {
  const { t, i18n } = useTranslation('admin');
  const { lang: storeLang } = useLanguageStore();
  const displayLang = storeLang ?? ((i18n.language as Language) ?? 'en');
  const qc = useQueryClient();

  const [q, setQ] = useState('');
  const [role, setRole] = useState('');
  const [isActive, setIsActive] = useState('');
  const [page, setPage] = useState(1);

  const { data, isLoading } = useQuery({
    queryKey: ['admin', 'users', { q, role, isActive, page }],
    queryFn: async () => {
      const params: Record<string, string | number> = { page, pageSize: 20 };
      if (q) params.q = q;
      if (role) params.role = role;
      if (isActive !== '') params.isActive = isActive;
      const { data } = await api.get<PaginatedResponse<AdminUser>>('/api/admin/users', { params });
      return data;
    },
  });

  const toggleMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      api.patch(`/api/admin/users/${id}`, { isActive }),
    onSuccess: (_, { isActive: newActive }) => {
      toast.success(newActive ? t('users.activateSuccess') : t('users.deactivateSuccess'));
      void qc.invalidateQueries({ queryKey: ['admin', 'users'] });
    },
    onError: () => toast.error(t('users.toggleError')),
  });

  const columns: DataTableColumn<AdminUser>[] = [
    {
      header: t('users.columns.name'),
      cell: (row) => <span className="font-medium text-fg">{row.fullName}</span>,
    },
    {
      header: t('users.columns.email'),
      cell: (row) => <span className="text-muted-fg">{row.email}</span>,
    },
    {
      header: t('users.columns.role'),
      cell: (row) => (
        <Badge variant={ROLE_VARIANT[row.role] ?? 'secondary'}>
          {t(`users.roles.${row.role}`)}
        </Badge>
      ),
    },
    {
      header: t('users.columns.status'),
      cell: (row) => (
        <Badge variant={row.isActive ? 'success' : 'secondary'}>
          {row.isActive ? t('users.active') : t('users.inactive')}
        </Badge>
      ),
    },
    {
      header: t('users.columns.joined'),
      cell: (row) => formatDate(row.createdAt, displayLang),
      className: 'whitespace-nowrap',
    },
    {
      header: t('users.columns.actions'),
      cell: (row) => (
        <Button
          size="sm"
          variant="outline"
          disabled={toggleMutation.isPending}
          onClick={() => toggleMutation.mutate({ id: row.id, isActive: !row.isActive })}
        >
          {row.isActive ? t('users.deactivate') : t('users.activate')}
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-fg">{t('users.title')}</h1>

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-48">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-fg pointer-events-none" />
          <Input
            className="pl-9"
            placeholder={t('users.search')}
            value={q}
            onChange={(e) => { setQ(e.target.value); setPage(1); }}
          />
        </div>
        <select
          value={role}
          onChange={(e) => { setRole(e.target.value); setPage(1); }}
          className="h-10 rounded-md border border-border bg-bg text-fg text-sm px-3 focus:outline-none focus:ring-2 focus:ring-primary"
        >
          <option value="">{t('users.allRoles')}</option>
          <option value="STUDENT">{t('users.roles.STUDENT')}</option>
          <option value="LIBRARIAN">{t('users.roles.LIBRARIAN')}</option>
          <option value="ADMIN">{t('users.roles.ADMIN')}</option>
        </select>
        <select
          value={isActive}
          onChange={(e) => { setIsActive(e.target.value); setPage(1); }}
          className="h-10 rounded-md border border-border bg-bg text-fg text-sm px-3 focus:outline-none focus:ring-2 focus:ring-primary"
        >
          <option value="">{t('users.allStatus')}</option>
          <option value="true">{t('users.active')}</option>
          <option value="false">{t('users.inactive')}</option>
        </select>
      </div>

      <DataTable
        columns={columns}
        data={data?.data ?? []}
        isLoading={isLoading}
        emptyMessage={t('users.empty')}
        meta={data?.meta}
        onPageChange={setPage}
        prevLabel={t('table.previous')}
        nextLabel={t('table.next')}
      />
    </div>
  );
}
