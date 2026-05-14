import type { Language } from '@/stores/language.store';

const LOCALE_MAP: Record<Language, string> = {
  en: 'en-US',
  ru: 'ru-RU',
  kk: 'kk-KZ',
};

export function formatDate(
  date: Date | string,
  lang: Language,
  options: Intl.DateTimeFormatOptions = { dateStyle: 'medium' },
): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  return new Intl.DateTimeFormat(LOCALE_MAP[lang], options).format(d);
}

export function formatNumber(
  num: number,
  lang: Language,
  options?: Intl.NumberFormatOptions,
): string {
  return new Intl.NumberFormat(LOCALE_MAP[lang], options).format(num);
}

export function formatCurrency(
  amount: number,
  lang: Language,
  currency = 'KZT',
): string {
  return new Intl.NumberFormat(LOCALE_MAP[lang], {
    style: 'currency',
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}
