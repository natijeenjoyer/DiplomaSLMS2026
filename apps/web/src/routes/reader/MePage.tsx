import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { api } from '@/lib/api';
import { formatDate } from '@/lib/intl';
import { useAuthStore } from '@/stores/auth.store';
import { useLanguageStore, type Language } from '@/stores/language.store';
import { useThemeStore, type ThemeMode } from '@/stores/theme.store';

interface MeResponse {
  id: string;
  email: string;
  fullName: string;
  role: string;
  language: string;
  theme: string;
  createdAt: string;
}

export function MePage() {
  const { t, i18n } = useTranslation('reader');
  const user = useAuthStore((s) => s.user);
  const { mode, setMode } = useThemeStore();
  const { lang, setLang } = useLanguageStore();

  const { data: me } = useQuery({
    queryKey: ['me'],
    queryFn: async () => {
      const { data } = await api.get<MeResponse>('/api/auth/me');
      return data;
    },
  });

  const THEME_OPTIONS: Array<{ value: ThemeMode; label: string }> = [
    { value: 'light', label: t('profile.themes.light') },
    { value: 'dark', label: t('profile.themes.dark') },
    { value: 'system', label: t('profile.themes.system') },
  ];

  const LANG_OPTIONS: Array<{ value: Language; label: string }> = [
    { value: 'en', label: 'English' },
    { value: 'ru', label: 'Русский' },
    { value: 'kk', label: 'Қазақша' },
  ];

  const displayLang = (i18n.language as Language) ?? 'en';

  return (
    <div className="max-w-2xl space-y-6">
      <h1 className="text-2xl font-bold text-fg">{t('profile.title')}</h1>

      {/* Identity */}
      <Card>
        <CardContent className="pt-6 space-y-4">
          <ProfileRow label={t('profile.fullName')} value={user?.fullName ?? '—'} />
          <ProfileRow label={t('profile.email')} value={user?.email ?? '—'} />
          <ProfileRow
            label={t('profile.role')}
            value={user?.role ? t(`profile.roles.${user.role}`) : '—'}
          />
          {me?.createdAt && (
            <ProfileRow
              label={t('profile.memberSince')}
              value={formatDate(me.createdAt, displayLang)}
            />
          )}
        </CardContent>
      </Card>

      {/* Preferences */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">{t('profile.preferences')}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Theme */}
          <div className="flex items-center justify-between">
            <span className="text-sm text-fg">{t('profile.theme')}</span>
            <div className="flex gap-1 rounded-lg border border-border p-1">
              {THEME_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  onClick={() => setMode(opt.value)}
                  className={`px-3 py-1 rounded-md text-xs font-medium transition-colors ${
                    mode === opt.value
                      ? 'bg-primary text-primary-fg'
                      : 'text-muted-fg hover:text-fg'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Language */}
          <div className="flex items-center justify-between">
            <span className="text-sm text-fg">{t('profile.language')}</span>
            <div className="flex gap-1 rounded-lg border border-border p-1">
              {LANG_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  onClick={() => {
                    setLang(opt.value);
                    void i18n.changeLanguage(opt.value);
                  }}
                  className={`px-3 py-1 rounded-md text-xs font-medium transition-colors ${
                    lang === opt.value
                      ? 'bg-primary text-primary-fg'
                      : 'text-muted-fg hover:text-fg'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function ProfileRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between py-1 border-b border-border last:border-0">
      <span className="text-sm text-muted-fg">{label}</span>
      <span className="text-sm font-medium text-fg">{value}</span>
    </div>
  );
}
