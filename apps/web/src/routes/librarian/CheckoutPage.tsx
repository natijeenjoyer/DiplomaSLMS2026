import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';
import type { AdminUser } from '@/types/admin';
import type { Book, PaginatedBooks } from '@/types/book';
import type { PaginatedResponse } from '@/types/reader';

export function CheckoutPage() {
  const { t } = useTranslation('librarian');
  const qc = useQueryClient();

  const [emailInput, setEmailInput] = useState('');
  const [emailQuery, setEmailQuery] = useState('');
  const [selectedUser, setSelectedUser] = useState<AdminUser | null>(null);

  const [bookInput, setBookInput] = useState('');
  const [bookQuery, setBookQuery] = useState('');
  const [selectedBook, setSelectedBook] = useState<Book | null>(null);

  const { data: userResults, isFetching: userFetching } = useQuery<PaginatedResponse<AdminUser>>({
    queryKey: ['admin-users-lookup', emailQuery],
    queryFn: () =>
      api
        .get(`/api/admin/users?q=${encodeURIComponent(emailQuery)}&pageSize=5`)
        .then((r) => r.data as PaginatedResponse<AdminUser>),
    enabled: emailQuery.length > 0,
  });

  const { data: bookResults, isFetching: bookFetching } = useQuery<PaginatedBooks>({
    queryKey: ['books-lookup', bookQuery],
    queryFn: () =>
      api
        .get(`/api/books?q=${encodeURIComponent(bookQuery)}&pageSize=5`)
        .then((r) => r.data as PaginatedBooks),
    enabled: bookQuery.length > 0,
  });

  const checkoutMutation = useMutation({
    mutationFn: () =>
      api.post('/api/loans', { userId: selectedUser!.id, bookId: selectedBook!.id }),
    onSuccess: () => {
      toast.success(t('checkout.success'));
      setEmailInput('');
      setEmailQuery('');
      setSelectedUser(null);
      setBookInput('');
      setBookQuery('');
      setSelectedBook(null);
      void qc.invalidateQueries({ queryKey: ['loans'] });
    },
    onError: () => toast.error(t('checkout.error')),
  });

  function searchReader() {
    setSelectedUser(null);
    setEmailQuery(emailInput.trim());
  }

  function searchBooks() {
    setSelectedBook(null);
    setBookQuery(bookInput.trim());
  }

  const canCheckout = selectedUser !== null && selectedBook !== null;

  return (
    <div className="space-y-8 max-w-2xl">
      <h1 className="text-2xl font-bold text-fg">{t('checkout.title')}</h1>

      {/* Reader search */}
      <section className="rounded-xl border border-border bg-card p-6 space-y-4">
        <h2 className="text-base font-semibold text-fg">{t('checkout.findReader')}</h2>
        <div className="flex gap-2">
          <input
            type="email"
            value={emailInput}
            onChange={(e) => setEmailInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && searchReader()}
            placeholder={t('checkout.emailPlaceholder')}
            className="flex-1 rounded-lg border border-border bg-bg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
          />
          <Button onClick={searchReader} disabled={!emailInput.trim() || userFetching} size="sm">
            {t('checkout.searchReader')}
          </Button>
        </div>

        {selectedUser ? (
          <div className="flex items-center justify-between rounded-lg bg-primary/10 px-4 py-3">
            <div>
              <p className="text-sm font-medium text-fg">{selectedUser.fullName}</p>
              <p className="text-xs text-muted-fg">{selectedUser.email}</p>
            </div>
            <button
              onClick={() => { setSelectedUser(null); setEmailQuery(''); }}
              className="text-xs text-muted-fg hover:text-fg"
            >
              ×
            </button>
          </div>
        ) : emailQuery && !userFetching && (
          <div className="space-y-1">
            {(userResults?.data ?? []).length === 0 ? (
              <p className="text-sm text-muted-fg">{t('checkout.noReaderFound')}</p>
            ) : (
              userResults?.data.map((u) => (
                <button
                  key={u.id}
                  onClick={() => setSelectedUser(u)}
                  className={cn(
                    'w-full text-left rounded-lg px-4 py-3 text-sm border border-border hover:bg-muted transition-colors',
                  )}
                >
                  <span className="font-medium text-fg">{u.fullName}</span>
                  <span className="ml-2 text-muted-fg">{u.email}</span>
                </button>
              ))
            )}
          </div>
        )}
      </section>

      {/* Book search */}
      <section className="rounded-xl border border-border bg-card p-6 space-y-4">
        <h2 className="text-base font-semibold text-fg">{t('checkout.findBook')}</h2>
        <div className="flex gap-2">
          <input
            type="text"
            value={bookInput}
            onChange={(e) => setBookInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && searchBooks()}
            placeholder={t('checkout.bookQueryPlaceholder')}
            className="flex-1 rounded-lg border border-border bg-bg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
          />
          <Button onClick={searchBooks} disabled={!bookInput.trim() || bookFetching} size="sm">
            {t('checkout.searchBook')}
          </Button>
        </div>

        {selectedBook ? (
          <div className="flex items-center justify-between rounded-lg bg-primary/10 px-4 py-3">
            <div>
              <p className="text-sm font-medium text-fg">{selectedBook.title}</p>
              <p className="text-xs text-muted-fg">{selectedBook.isbn}</p>
            </div>
            <button
              onClick={() => { setSelectedBook(null); setBookQuery(''); }}
              className="text-xs text-muted-fg hover:text-fg"
            >
              ×
            </button>
          </div>
        ) : bookQuery && !bookFetching && (
          <div className="space-y-1">
            {(bookResults?.data ?? []).length === 0 ? (
              <p className="text-sm text-muted-fg">{t('checkout.noBooksFound')}</p>
            ) : (
              bookResults?.data.map((b) => (
                <button
                  key={b.id}
                  onClick={() => b.availableCopies > 0 && setSelectedBook(b)}
                  disabled={b.availableCopies === 0}
                  className={cn(
                    'w-full text-left rounded-lg px-4 py-3 text-sm border border-border transition-colors',
                    b.availableCopies > 0
                      ? 'hover:bg-muted cursor-pointer'
                      : 'opacity-50 cursor-not-allowed',
                  )}
                >
                  <span className="font-medium text-fg">{b.title}</span>
                  <span className="ml-2 text-muted-fg text-xs">{b.isbn}</span>
                  {b.availableCopies === 0 && (
                    <span className="ml-2 text-xs text-red-500">{t('checkout.notAvailable')}</span>
                  )}
                </button>
              ))
            )}
          </div>
        )}
      </section>

      <Button
        onClick={() => checkoutMutation.mutate()}
        disabled={!canCheckout || checkoutMutation.isPending}
        className="w-full sm:w-auto"
      >
        {t('checkout.submit')}
      </Button>
    </div>
  );
}
