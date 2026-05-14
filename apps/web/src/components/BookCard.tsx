import { BookOpen } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import type { Book } from '@/types/book';

interface BookCardProps {
  book: Book;
}

export function BookCard({ book }: BookCardProps) {
  const { t } = useTranslation('catalog');
  const available = book.availableCopies > 0;

  return (
    <Link to={`/books/${book.id}`} className="group block focus:outline-none">
      <Card className="h-full overflow-hidden hover:shadow-md transition-shadow group-focus-visible:ring-2 group-focus-visible:ring-primary">
        {/* Cover */}
        <div className="aspect-[2/3] w-full bg-muted flex items-center justify-center overflow-hidden">
          {book.coverUrl ? (
            <img
              src={book.coverUrl}
              alt={book.title}
              className="h-full w-full object-cover"
              loading="lazy"
            />
          ) : (
            <BookOpen size={40} className="text-muted-fg/40" />
          )}
        </div>

        <CardContent className="p-3 space-y-1.5">
          {/* Badges row */}
          <div className="flex flex-wrap gap-1">
            <Badge variant={available ? 'success' : 'secondary'} className="text-[10px] px-1.5 py-0">
              {available ? t('book.available') : t('book.unavailable')}
            </Badge>
            <Badge variant="outline" className="text-[10px] px-1.5 py-0 uppercase">
              {t(`languages.${book.language}`, { defaultValue: book.language.toUpperCase() })}
            </Badge>
          </div>

          {/* Title */}
          <p className={cn(
            'text-sm font-semibold text-fg leading-snug line-clamp-2',
            'group-hover:text-primary transition-colors',
          )}>
            {book.title}
          </p>

          {/* Authors */}
          {book.authors.length > 0 && (
            <p className="text-xs text-muted-fg line-clamp-1">
              {book.authors.join(', ')}
            </p>
          )}

          {/* Year */}
          {book.year && (
            <p className="text-xs text-muted-fg">{book.year}</p>
          )}
        </CardContent>
      </Card>
    </Link>
  );
}
