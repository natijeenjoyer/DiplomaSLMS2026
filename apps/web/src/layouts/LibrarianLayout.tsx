import { BarChart2, BookCheck, BookOpen, Users } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { NavLink, Outlet } from 'react-router-dom';
import { cn } from '@/lib/utils';

export function LibrarianLayout() {
  const { t } = useTranslation('librarian');

  const TABS = [
    { to: '/librarian', label: t('nav.overview'), icon: BarChart2, end: true },
    { to: '/librarian/checkout', label: t('nav.checkout'), icon: BookOpen },
    { to: '/librarian/returns', label: t('nav.returns'), icon: BookCheck },
    { to: '/librarian/readers', label: t('nav.readers'), icon: Users },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8">
      <nav className="flex gap-1 overflow-x-auto pb-1 mb-8 border-b border-border">
        {TABS.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              cn(
                'flex items-center gap-2 px-3 py-2 text-sm font-medium rounded-t-md whitespace-nowrap transition-colors border-b-2 -mb-px',
                isActive
                  ? 'border-primary text-primary'
                  : 'border-transparent text-muted-fg hover:text-fg hover:border-border',
              )
            }
          >
            <Icon size={15} />
            {label}
          </NavLink>
        ))}
      </nav>
      <Outlet />
    </div>
  );
}
