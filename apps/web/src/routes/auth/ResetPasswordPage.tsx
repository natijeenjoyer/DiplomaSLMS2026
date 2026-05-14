import { useTranslation } from 'react-i18next';

export function ResetPasswordPage() {
  const { t } = useTranslation('auth');
  return (
    <div className="mx-auto max-w-md px-4 py-20">
      <h1 className="text-3xl font-bold text-fg">{t('resetPassword.title')}</h1>
      <p className="mt-2 text-muted-fg">{t('resetPassword.coming')}</p>
    </div>
  );
}
