import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { api } from '@/lib/api';
import type { AdminSettings } from '@/types/admin';

const SETTING_KEYS: Array<keyof AdminSettings> = [
  'loan_period_days',
  'max_books_per_user',
  'max_renewals',
  'fine_rate_per_day_kzt',
  'reservation_ready_ttl_hours',
];

export function AdminSettingsPage() {
  const { t } = useTranslation('admin');
  const qc = useQueryClient();

  const { data: settings, isLoading } = useQuery({
    queryKey: ['admin', 'settings'],
    queryFn: async () => {
      const { data } = await api.get<AdminSettings>('/api/admin/settings');
      return data;
    },
  });

  // Track only what the user has explicitly changed; base comes from `settings`
  const [overrides, setOverrides] = useState<Record<string, string>>({});

  const values = useMemo(() => {
    const base: Record<string, string> = {};
    for (const key of SETTING_KEYS) {
      base[key as string] = settings?.[key] !== undefined ? String(settings[key]) : '';
    }
    return { ...base, ...overrides };
  }, [settings, overrides]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload: Record<string, number> = {};
      for (const key of SETTING_KEYS) {
        const v = parseFloat(values[key as string] ?? '');
        if (!isNaN(v)) payload[key as string] = v;
      }
      const { data } = await api.patch<AdminSettings>('/api/admin/settings', payload);
      return data;
    },
    onSuccess: () => {
      toast.success(t('settings.saveSuccess'));
      setOverrides({});
      void qc.invalidateQueries({ queryKey: ['admin', 'settings'] });
    },
    onError: () => toast.error(t('settings.saveError')),
  });

  return (
    <div className="max-w-xl space-y-6">
      <h1 className="text-2xl font-bold text-fg">{t('settings.title')}</h1>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">{t('settings.title')}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {SETTING_KEYS.map((key) => (
            <div key={key as string} className="flex items-center justify-between gap-4">
              <label htmlFor={key as string} className="text-sm text-fg flex-1">
                {t(`settings.fields.${key as string}`)}
              </label>
              {isLoading ? (
                <div className="h-9 w-24 animate-pulse rounded-md bg-muted" />
              ) : (
                <input
                  id={key as string}
                  type="number"
                  min={0}
                  step={key === 'fine_rate_per_day_kzt' ? 10 : 1}
                  value={values[key as string] ?? ''}
                  onChange={(e) =>
                    setOverrides((prev) => ({ ...prev, [key as string]: e.target.value }))
                  }
                  className="w-24 h-9 rounded-md border border-border bg-bg text-fg text-sm px-3 text-right focus:outline-none focus:ring-2 focus:ring-primary"
                />
              )}
            </div>
          ))}

          <div className="pt-2">
            <Button
              onClick={() => saveMutation.mutate()}
              disabled={saveMutation.isPending || isLoading}
              className="w-full sm:w-auto"
            >
              {saveMutation.isPending ? '…' : t('settings.save')}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
