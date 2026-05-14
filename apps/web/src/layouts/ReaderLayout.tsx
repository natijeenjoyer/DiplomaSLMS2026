import { BookOpen, Clock, CreditCard, Bookmark, User } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { NavLink, Outlet } from 'react-router-dom';
import { cn } from '@/lib/utils';

export function ReaderLayout() {
  const { t } = useTranslation('reader');

  const TABS = [
    { to: '/me', label: t('nav.profile'), icon: User, end: true },
    { to: '/me/loans', label: t('nav.loans'), icon: BookOpen },
    { to: '/me/history', label: t('nav.history'), icon: Clock },
    { to: '/me/reservations', label: t('nav.reservations'), icon: Bookmark },
    { to: '/me/fines', label: t('nav.fines'), icon: CreditCard },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8">
      {/* Sub-nav */}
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
