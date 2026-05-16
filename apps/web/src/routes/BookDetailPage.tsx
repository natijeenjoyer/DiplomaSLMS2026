import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import axios from 'axios';
import { ArrowLeft, BookOpen } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api';
import { useAuthStore } from '@/stores/auth.store';
import type { Book } from '@/types/book';
import type { PaginatedResponse, Reservation } from '@/types/reader';

function categoryName(cat: Book['category'], lang: string) {
  if (lang === 'kk') return cat.nameKk;
  if (lang === 'ru') return cat.nameRu;
  return cat.nameEn;
}

function Skeleton({ className }: { className?: string }) {
  return <div className={`animate-pulse rounded bg-muted ${className ?? ''}`} />;
}

function MetaRow({ label, value }: { label: string; value: string | number | null | undefined }) {
  if (!value) return null;
  return (
    <div className="flex gap-2 text-sm">
      <span className="text-muted-fg w-28 shrink-0">{label}</span>
      <span className="text-fg">{value}</span>
    </div>
  );
}

export function BookDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { t, i18n } = useTranslation('catalog');
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const qc = useQueryClient();

  const { data: book, isLoading, isError } = useQuery({
    queryKey: ['book', id],
    queryFn: async () => {
      const { data } = await api.get<Book>(`/api/books/${id}`);
      return data;
    },
    enabled: !!id,
    retry: (count, err) => {
      if (axios.isAxiosError(err) && err.response?.status === 404) return false;
      return count < 2;
    },
  });

  const { data: myReservation } = useQuery({
    queryKey: ['reservations', 'me', { bookId: id, status: 'PENDING' }],
    queryFn: async () => {
      const { data } = await api.get<PaginatedResponse<Reservation>>('/api/reservations/me', {
        params: { bookId: id, status: 'PENDING', pageSize: 1 },
      });
      return data.data[0] ?? null;
    },
    enabled: !!id && !!user && user.role === 'STUDENT',
  });

  const reserveMutation = useMutation({
    mutationFn: async () => {
      const { data } = await api.post<Reservation>('/api/reservations', { bookId: id });
      return data;
    },
    onSuccess: (data) => {
      if (typeof data.position === 'number') {
        toast.success(t('book.reserveSuccessWithPosition', { position: data.position }));
      } else {
        toast.success(t('book.reserveSuccess'));
      }
      void qc.invalidateQueries({ queryKey: ['reservations', 'me'] });
    },
    onError: (err) => {
      if (axios.isAxiosError(err) && err.response?.status === 409) {
        toast.error(t('book.alreadyReserved'));
      } else {
        toast.error(t('book.reserveError'));
      }
    },
  });

  if (isLoading) {
    return (
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-10">
        <Skeleton className="h-4 w-28 mb-8" />
        <div className="flex flex-col sm:flex-row gap-10">
          <Skeleton className="w-full sm:w-56 aspect-[2/3] shrink-0 rounded-xl" />
          <div className="flex-1 space-y-4 pt-2">
            <Skeleton className="h-8 w-3/4" />
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-4 w-1/3" />
            <Skeleton className="h-20 w-full mt-4" />
            <Skeleton className="h-10 w-36 mt-6" />
          </div>
        </div>
      </div>
    );
  }

  if (isError || !book) {
    return (
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-16 text-center space-y-4">
        <BookOpen size={48} className="mx-auto text-muted-fg/40" />
        <p className="text-lg font-semibold text-fg">{t('book.notFound')}</p>
        <Button variant="outline" asChild>
          <Link to="/catalog">
            <ArrowLeft size={15} className="mr-1" />
            {t('book.backToCatalog')}
          </Link>
        </Button>
      </div>
    );
  }

  const available = book.availableCopies > 0;

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-10">
      {/* Back link */}
      <button
        onClick={() => navigate(-1)}
        className="flex items-center gap-1.5 text-sm text-muted-fg hover:text-fg mb-8 transition-colors"
      >
        <ArrowLeft size={15} />
        {t('book.backToCatalog')}
      </button>

      <div className="flex flex-col sm:flex-row gap-10">
        {/* Cover */}
        <div className="w-full sm:w-56 shrink-0">
          <div className="aspect-[2/3] rounded-xl overflow-hidden bg-muted flex items-center justify-center shadow-md">
            {book.coverUrl ? (
              <img src={book.coverUrl} alt={book.title} className="h-full w-full object-cover" />
            ) : (
              <BookOpen size={48} className="text-muted-fg/40" />
            )}
          </div>
        </div>

        {/* Details */}
        <div className="flex-1 min-w-0">
          {/* Badges */}
          <div className="flex flex-wrap gap-2 mb-3">
            <Badge variant={available ? 'success' : 'secondary'}>
              {available ? t('book.available') : t('book.unavailable')}
            </Badge>
            <Badge variant="outline" className="uppercase">
              {t(`languages.${book.language}`, { defaultValue: book.language.toUpperCase() })}
            </Badge>
          </div>

          <h1 className="text-2xl sm:text-3xl font-bold text-fg leading-tight">{book.title}</h1>

          {book.authors.length > 0 && (
            <p className="mt-2 text-muted-fg">{book.authors.join(', ')}</p>
          )}

          {/* Copies */}
          <p className="mt-3 text-sm text-muted-fg">
            {t('book.copies', { available: book.availableCopies, total: book.totalCopies })}
          </p>

          {/* Reserve / borrow action */}
          <div className="mt-5">
            {!user ? (
              <Button asChild>
                <Link to={`/login?redirect=${encodeURIComponent(`/books/${book.id}`)}`}>
                  {t('book.signInToReserve')}
                </Link>
              </Button>
            ) : available ? (
              <div className="rounded-lg bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 px-4 py-3 text-sm text-green-800 dark:text-green-300">
                {t('book.borrowAtDesk')}
              </div>
            ) : user.role !== 'STUDENT' ? null : myReservation ? (
              <div className="rounded-lg bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 px-4 py-3 text-sm text-amber-800 dark:text-amber-300 flex flex-wrap items-center gap-3">
                <span>{t('book.queuePosition', { position: myReservation.position ?? '?' })}</span>
                <Link
                  to="/me/reservations"
                  className="font-medium underline underline-offset-2 hover:no-underline"
                >
                  {t('book.viewReservations')}
                </Link>
              </div>
            ) : (
              <Button
                onClick={() => reserveMutation.mutate()}
                disabled={reserveMutation.isPending}
              >
                {reserveMutation.isPending ? '…' : t('book.reserve')}
              </Button>
            )}
          </div>

          {/* Metadata */}
          <div className="mt-8 space-y-2 border-t border-border pt-6">
            <MetaRow label={t('book.category')} value={categoryName(book.category, i18n.language)} />
            <MetaRow label={t('book.publisher')} value={book.publisher} />
            <MetaRow label={t('book.year')} value={book.year} />
            <MetaRow label={t('book.isbn')} value={book.isbn} />
            <MetaRow label={t('book.location')} value={book.location} />
          </div>

          {/* Description */}
          {book.description && (
            <div className="mt-6">
              <p className="text-sm text-fg leading-relaxed whitespace-pre-line">{book.description}</p>
            </div>
          )}
          {!book.description && (
            <p className="mt-6 text-sm text-muted-fg italic">{t('book.noDescription')}</p>
          )}
        </div>
      </div>
    </div>
  );
}
