import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, BookOpen, Clock, TrendingUp, Users } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { api } from '@/lib/api';
import type { AdminStats } from '@/types/admin';

interface StatCardProps {
  label: string;
  value: number | undefined;
  icon: React.ElementType;
  accent?: string;
}

function StatCard({ label, value, icon: Icon, accent = 'text-primary' }: StatCardProps) {
  return (
    <Card>
      <CardContent className="pt-6 pb-5">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-xs font-semibold text-muted-fg uppercase tracking-wide">{label}</p>
            {value === undefined ? (
              <div className="mt-2 h-8 w-20 animate-pulse rounded bg-muted" />
            ) : (
              <p className="mt-1 text-3xl font-bold text-fg">{value.toLocaleString()}</p>
            )}
          </div>
          <div className={`p-2 rounded-lg bg-muted/60 ${accent}`}>
            <Icon size={20} />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export function AdminDashboard() {
  const { t } = useTranslation('admin');

  const { data } = useQuery({
    queryKey: ['admin', 'stats'],
    queryFn: async () => {
      const { data } = await api.get<AdminStats>('/api/admin/stats');
      return data;
    },
    refetchInterval: 60_000,
  });

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-bold text-fg">{t('nav.overview')}</h1>

      {/* Stat cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <StatCard label={t('stats.totalBooks')} value={data?.totalBooks} icon={BookOpen} />
        <StatCard label={t('stats.totalUsers')} value={data?.totalUsers} icon={Users} />
        <StatCard
          label={t('stats.activeLoans')}
          value={data?.activeLoans}
          icon={TrendingUp}
          accent="text-green-600 dark:text-green-400"
        />
        <StatCard
          label={t('stats.overdueLoans')}
          value={data?.overdueLoans}
          icon={AlertTriangle}
          accent="text-red-600 dark:text-red-400"
        />
        <StatCard
          label={t('stats.totalReservations')}
          value={data?.totalReservations}
          icon={Clock}
          accent="text-amber-600 dark:text-amber-400"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Daily checkouts chart */}
        <Card className="lg:col-span-2">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">{t('chart.title')}</CardTitle>
          </CardHeader>
          <CardContent>
            {!data ? (
              <div className="h-52 animate-pulse bg-muted rounded" />
            ) : data.dailyCheckouts.length === 0 ? (
              <p className="py-16 text-center text-sm text-muted-fg">{t('chart.noData')}</p>
            ) : (
              <ResponsiveContainer width="100%" height={210}>
                <BarChart data={data.dailyCheckouts} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--color-border))" />
                  <XAxis
                    dataKey="date"
                    tick={{ fontSize: 10, fill: 'hsl(var(--color-muted-fg))' }}
                    tickFormatter={(v: string) => v.slice(5)}
                    interval="preserveStartEnd"
                  />
                  <YAxis
                    tick={{ fontSize: 10, fill: 'hsl(var(--color-muted-fg))' }}
                    allowDecimals={false}
                    label={{ value: t('chart.yAxis'), angle: -90, position: 'insideLeft', fontSize: 10, fill: 'hsl(var(--color-muted-fg))' }}
                  />
                  <Tooltip
                    contentStyle={{
                      background: 'hsl(var(--color-card))',
                      border: '1px solid hsl(var(--color-border))',
                      borderRadius: '8px',
                      fontSize: 12,
                      color: 'hsl(var(--color-fg))',
                    }}
                  />
                  <Bar dataKey="count" fill="hsl(var(--color-primary))" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        {/* Top categories */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">{t('topCategories.title')}</CardTitle>
          </CardHeader>
          <CardContent>
            {!data ? (
              <div className="space-y-3">
                {Array.from({ length: 5 }).map((_, i) => (
                  <div key={i} className="h-8 animate-pulse rounded bg-muted" />
                ))}
              </div>
            ) : data.topCategories.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-fg">{t('chart.noData')}</p>
            ) : (
              <ol className="space-y-3">
                {data.topCategories.map((cat, i) => {
                  const max = data.topCategories[0].loanCount;
                  const pct = max > 0 ? Math.round((cat.loanCount / max) * 100) : 0;
                  return (
                    <li key={cat.categoryId}>
                      <div className="flex justify-between text-sm mb-1">
                        <span className="text-fg font-medium truncate">
                          <span className="text-muted-fg mr-1.5">{i + 1}.</span>
                          {cat.name}
                        </span>
                        <span className="text-muted-fg shrink-0 ml-2">
                          {cat.loanCount} {t('topCategories.loans')}
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-muted">
                        <div
                          className="h-1.5 rounded-full bg-primary transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
