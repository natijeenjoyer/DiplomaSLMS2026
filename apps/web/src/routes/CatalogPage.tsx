import { useQuery } from '@tanstack/react-query';
import { Filter, Search, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { BookCard } from '@/components/BookCard';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { api } from '@/lib/api';
import type { Category, PaginatedBooks } from '@/types/book';

function categoryName(cat: Category, lang: string) {
  if (lang === 'kk') return cat.nameKk;
  if (lang === 'ru') return cat.nameRu;
  return cat.nameEn;
}

function BookCardSkeleton() {
  return (
    <div className="rounded-lg border border-border overflow-hidden animate-pulse">
      <div className="aspect-[2/3] bg-muted" />
      <div className="p-3 space-y-2">
        <div className="h-3 bg-muted rounded w-1/2" />
        <div className="h-4 bg-muted rounded w-full" />
        <div className="h-3 bg-muted rounded w-3/4" />
      </div>
    </div>
  );
}

export function CatalogPage() {
  const { t, i18n } = useTranslation('catalog');
  const [searchParams, setSearchParams] = useSearchParams();
  const [filtersOpen, setFiltersOpen] = useState(false);

  const q = searchParams.get('q') ?? '';
  const categoryId = searchParams.get('categoryId') ?? '';
  const language = searchParams.get('language') ?? '';
  const available = searchParams.get('available') === 'true';
  const sort = (searchParams.get('sort') ?? 'newest') as 'newest' | 'title' | 'year';
  const page = Math.max(1, Number(searchParams.get('page') ?? 1));

  const [searchInput, setSearchInput] = useState(q);

  // Debounce search input → URL param
  useEffect(() => {
    const id = setTimeout(() => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (searchInput) next.set('q', searchInput);
          else next.delete('q');
          next.delete('page');
          return next;
        },
        { replace: true },
      );
    }, 300);
    return () => clearTimeout(id);
  }, [searchInput, setSearchParams]);

  function setParam(key: string, value: string | null) {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (value === null || value === '') next.delete(key);
        else next.set(key, value);
        if (key !== 'page') next.delete('page');
        return next;
      },
      { replace: true },
    );
  }

  function clearAll() {
    setSearchInput('');
    setSearchParams({}, { replace: true });
  }

  const hasFilters = !!(q || categoryId || language || available);

  const booksQuery = useQuery({
    queryKey: ['books', { q, categoryId, language, available: available || undefined, sort, page }],
    queryFn: async () => {
      const params: Record<string, string | number | boolean> = { page, pageSize: 20, sort };
      if (q) params.q = q;
      if (categoryId) params.categoryId = categoryId;
      if (language) params.language = language;
      if (available) params.available = true;
      const { data } = await api.get<PaginatedBooks>('/api/books', { params });
      return data;
    },
    placeholderData: (prev) => prev,
  });

  const categoriesQuery = useQuery({
    queryKey: ['categories'],
    queryFn: async () => {
      const { data } = await api.get<Category[]>('/api/categories');
      return data;
    },
    staleTime: 5 * 60 * 1000,
  });

  const books = booksQuery.data?.data ?? [];
  const meta = booksQuery.data?.meta;
  const categories = categoriesQuery.data ?? [];

  const SORT_OPTIONS: Array<{ value: 'newest' | 'title' | 'year'; label: string }> = [
    { value: 'newest', label: t('sort.newest') },
    { value: 'title', label: t('sort.title') },
    { value: 'year', label: t('sort.year') },
  ];

  const LANGUAGE_OPTIONS = [
    { value: 'en', label: t('languages.en') },
    { value: 'ru', label: t('languages.ru') },
    { value: 'kk', label: t('languages.kk') },
  ];

  const FilterPanel = (
    <div className="space-y-6">
      {/* Language */}
      <div>
        <p className="text-xs font-semibold text-muted-fg uppercase tracking-wide mb-2">
          {t('filters.language')}
        </p>
        <div className="space-y-1">
          <button
            onClick={() => setParam('language', null)}
            className={`w-full text-left text-sm px-2 py-1.5 rounded-md transition-colors ${
              !language ? 'bg-primary/10 text-primary font-medium' : 'hover:bg-muted text-fg'
            }`}
          >
            {t('filters.allLanguages')}
          </button>
          {LANGUAGE_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              onClick={() => setParam('language', language === opt.value ? null : opt.value)}
              className={`w-full text-left text-sm px-2 py-1.5 rounded-md transition-colors ${
                language === opt.value
                  ? 'bg-primary/10 text-primary font-medium'
                  : 'hover:bg-muted text-fg'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Category */}
      <div>
        <p className="text-xs font-semibold text-muted-fg uppercase tracking-wide mb-2">
          {t('filters.category')}
        </p>
        <div className="space-y-1 max-h-56 overflow-y-auto pr-1">
          <button
            onClick={() => setParam('categoryId', null)}
            className={`w-full text-left text-sm px-2 py-1.5 rounded-md transition-colors ${
              !categoryId ? 'bg-primary/10 text-primary font-medium' : 'hover:bg-muted text-fg'
            }`}
          >
            {t('filters.allCategories')}
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              onClick={() => setParam('categoryId', categoryId === cat.id ? null : cat.id)}
              className={`w-full text-left text-sm px-2 py-1.5 rounded-md transition-colors ${
                categoryId === cat.id
                  ? 'bg-primary/10 text-primary font-medium'
                  : 'hover:bg-muted text-fg'
              }`}
            >
              {categoryName(cat, i18n.language)}
            </button>
          ))}
        </div>
      </div>

      {/* Availability */}
      <div>
        <p className="text-xs font-semibold text-muted-fg uppercase tracking-wide mb-2">
          {t('filters.availability', { defaultValue: 'Availability' })}
        </p>
        <label className="flex items-center gap-2 cursor-pointer text-sm text-fg">
          <input
            type="checkbox"
            checked={available}
            onChange={(e) => setParam('available', e.target.checked ? 'true' : null)}
            className="rounded border-border accent-primary"
          />
          {t('filters.availableOnly')}
        </label>
      </div>

      {/* Clear all */}
      {hasFilters && (
        <button
          onClick={clearAll}
          className="text-xs text-muted-fg hover:text-fg underline underline-offset-2 transition-colors"
        >
          {t('filters.clearAll')}
        </button>
      )}
    </div>
  );

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8">
      {/* Page header */}
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-fg">{t('title')}</h1>
        <p className="mt-1 text-muted-fg text-sm">{t('subtitle')}</p>
      </div>

      {/* Search + sort bar */}
      <div className="flex flex-col sm:flex-row gap-3 mb-6">
        <div className="relative flex-1">
          <Search
            size={16}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-fg pointer-events-none"
          />
          <Input
            className="pl-9"
            placeholder={t('search.placeholder')}
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
          />
          {searchInput && (
            <button
              onClick={() => setSearchInput('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-fg hover:text-fg"
            >
              <X size={14} />
            </button>
          )}
        </div>

        {/* Sort */}
        <select
          value={sort}
          onChange={(e) => setParam('sort', e.target.value)}
          className="h-10 rounded-md border border-border bg-bg text-fg text-sm px-3 focus:outline-none focus:ring-2 focus:ring-primary"
          aria-label={t('sort.label')}
        >
          {SORT_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>

        {/* Mobile filters toggle */}
        <Button
          variant="outline"
          className="sm:hidden flex items-center gap-2"
          onClick={() => setFiltersOpen((o) => !o)}
        >
          <Filter size={15} />
          {t('search.filters')}
          {hasFilters && (
            <Badge variant="default" className="ml-1 px-1.5 py-0 text-[10px]">
              !
            </Badge>
          )}
        </Button>
      </div>

      <div className="flex gap-8">
        {/* Filter sidebar — desktop */}
        <aside className="hidden sm:block w-52 shrink-0">{FilterPanel}</aside>

        {/* Main content */}
        <div className="flex-1 min-w-0">
          {/* Mobile filter panel */}
          {filtersOpen && (
            <div className="sm:hidden mb-6 p-4 rounded-lg border border-border bg-surface">
              {FilterPanel}
            </div>
          )}

          {/* Results count */}
          <div className="flex items-center justify-between mb-4">
            {meta && !booksQuery.isLoading && (
              <p className="text-sm text-muted-fg">
                {t('results.count', { count: meta.total })}
              </p>
            )}
          </div>

          {/* Grid */}
          {booksQuery.isLoading ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
              {Array.from({ length: 10 }).map((_, i) => (
                <BookCardSkeleton key={i} />
              ))}
            </div>
          ) : booksQuery.isError ? (
            <div className="py-16 text-center text-muted-fg">
              <p>Something went wrong. Please refresh.</p>
            </div>
          ) : books.length === 0 ? (
            <div className="py-16 text-center space-y-3">
              <p className="text-muted-fg">{t('results.empty')}</p>
              {hasFilters && (
                <Button variant="outline" size="sm" onClick={clearAll}>
                  {t('results.clearFilters')}
                </Button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
              {books.map((book) => (
                <BookCard key={book.id} book={book} />
              ))}
            </div>
          )}

          {/* Pagination */}
          {meta && meta.totalPages > 1 && (
            <div className="mt-8 flex items-center justify-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => setParam('page', String(page - 1))}
              >
                {t('pagination.previous')}
              </Button>

              {/* Page numbers — show up to 5 around current */}
              {Array.from({ length: meta.totalPages }, (_, i) => i + 1)
                .filter((p) => Math.abs(p - page) <= 2 || p === 1 || p === meta.totalPages)
                .reduce<(number | '…')[]>((acc, p, idx, arr) => {
                  if (idx > 0 && p - (arr[idx - 1] as number) > 1) acc.push('…');
                  acc.push(p);
                  return acc;
                }, [])
                .map((p, i) =>
                  p === '…' ? (
                    <span key={`ellipsis-${i}`} className="text-muted-fg px-1 text-sm">
                      …
                    </span>
                  ) : (
                    <Button
                      key={p}
                      variant={p === page ? 'default' : 'outline'}
                      size="sm"
                      className="w-9"
                      onClick={() => setParam('page', String(p))}
                    >
                      {p}
                    </Button>
                  ),
                )}

              <Button
                variant="outline"
                size="sm"
                disabled={page >= meta.totalPages}
                onClick={() => setParam('page', String(page + 1))}
              >
                {t('pagination.next')}
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
