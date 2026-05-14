import { useTranslation } from 'react-i18next';

export function CatalogPage() {
  const { t } = useTranslation('catalog');
  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12">
      <h1 className="text-3xl font-bold text-fg">{t('title')}</h1>
      <p className="mt-2 text-muted-fg">{t('subtitle')}</p>
    </div>
  );
}
