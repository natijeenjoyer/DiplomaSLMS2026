import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export interface DataTableColumn<T> {
  header: string;
  cell: (row: T) => ReactNode;
  className?: string;
}

interface Meta {
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

interface DataTableProps<T extends { id: string }> {
  columns: DataTableColumn<T>[];
  data: T[];
  isLoading?: boolean;
  skeletonRows?: number;
  emptyMessage: string;
  meta?: Meta;
  onPageChange?: (page: number) => void;
  prevLabel?: string;
  nextLabel?: string;
}

export function DataTable<T extends { id: string }>({
  columns,
  data,
  isLoading,
  skeletonRows = 5,
  emptyMessage,
  meta,
  onPageChange,
  prevLabel = 'Previous',
  nextLabel = 'Next',
}: DataTableProps<T>) {
  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-border overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/50">
                {columns.map((col) => (
                  <th
                    key={col.header}
                    className={cn(
                      'px-4 py-3 text-left text-xs font-semibold text-muted-fg uppercase tracking-wide',
                      col.className,
                    )}
                  >
                    {col.header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {isLoading
                ? Array.from({ length: skeletonRows }).map((_, i) => (
                    <tr key={i} className="animate-pulse">
                      {columns.map((col) => (
                        <td key={col.header} className="px-4 py-3">
                          <div className="h-4 bg-muted rounded w-3/4" />
                        </td>
                      ))}
                    </tr>
                  ))
                : data.length === 0
                  ? (
                    <tr>
                      <td colSpan={columns.length} className="px-4 py-12 text-center text-muted-fg">
                        {emptyMessage}
                      </td>
                    </tr>
                  )
                  : data.map((row) => (
                    <tr key={row.id} className="hover:bg-muted/30 transition-colors">
                      {columns.map((col) => (
                        <td key={col.header} className={cn('px-4 py-3', col.className)}>
                          {col.cell(row)}
                        </td>
                      ))}
                    </tr>
                  ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Pagination */}
      {meta && meta.totalPages > 1 && onPageChange && (
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted-fg">
            {meta.total} total · page {meta.page}/{meta.totalPages}
          </span>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={meta.page <= 1}
              onClick={() => onPageChange(meta.page - 1)}
            >
              {prevLabel}
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={meta.page >= meta.totalPages}
              onClick={() => onPageChange(meta.page + 1)}
            >
              {nextLabel}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
