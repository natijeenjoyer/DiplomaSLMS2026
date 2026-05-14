import { BookOpen, Menu, X } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { ChatWidget } from '@/components/ChatWidget';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { ThemeToggle } from '@/components/ThemeToggle';
import { UserMenu } from '@/components/UserMenu';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useAuthStore } from '@/stores/auth.store';

export function AppShell() {
  const { t } = useTranslation('common');
  const [mobileOpen, setMobileOpen] = useState(false);
  const user = useAuthStore((s) => s.user);

  const NAV_LINKS: Array<{ to: string; label: string; end?: boolean }> = [
    { to: '/', label: t('nav.home'), end: true },
    { to: '/catalog', label: t('nav.catalog') },
  ];

  const ROLE_LINKS: Array<{ to: string; label: string }> = [
    ...(user ? [{ to: '/me', label: t('nav.myLibrary') }] : []),
    ...(user?.role === 'LIBRARIAN' || user?.role === 'ADMIN'
      ? [{ to: '/librarian', label: t('nav.librarian') }]
      : []),
    ...(user?.role === 'ADMIN' ? [{ to: '/admin', label: t('nav.admin') }] : []),
  ];

  return (
    <div className="min-h-screen flex flex-col bg-bg">
      {/* Sticky top nav */}
      <header className="sticky top-0 z-40 border-b border-border bg-card/80 backdrop-blur-sm">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex h-16 items-center justify-between">
            {/* Logo */}
            <Link to="/" className="flex items-center gap-2 font-bold text-lg text-fg shrink-0">
              <BookOpen size={22} className="text-primary" />
              SLMS
            </Link>

            {/* Desktop nav */}
            <nav className="hidden md:flex items-center gap-1">
              {NAV_LINKS.map(({ to, label, end }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={end}
                  className={({ isActive }) =>
                    cn(
                      'rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                      isActive
                        ? 'bg-muted text-fg'
                        : 'text-muted-fg hover:bg-muted hover:text-fg',
                    )
                  }
                >
                  {label}
                </NavLink>
              ))}
            </nav>

            {/* Right controls */}
            <div className="flex items-center gap-1">
              <LanguageSwitcher />
              <ThemeToggle />
              <div className="hidden md:block">
                <UserMenu />
              </div>
              {/* Mobile hamburger */}
              <Button
                variant="ghost"
                size="icon"
                className="md:hidden"
                onClick={() => setMobileOpen((o) => !o)}
                aria-label={mobileOpen ? t('aria.closeMenu') : t('aria.openMenu')}
              >
                {mobileOpen ? <X size={18} /> : <Menu size={18} />}
              </Button>
            </div>
          </div>
        </div>

        {/* Mobile nav */}
        {mobileOpen && (
          <div className="md:hidden border-t border-border px-4 py-3 flex flex-col gap-1 bg-card">
            {NAV_LINKS.map(({ to, label, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  cn(
                    'rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                    isActive
                      ? 'bg-muted text-fg'
                      : 'text-muted-fg hover:bg-muted hover:text-fg',
                  )
                }
              >
                {label}
              </NavLink>
            ))}
            {ROLE_LINKS.length > 0 && (
              <>
                <div className="my-1 h-px bg-border" />
                {ROLE_LINKS.map(({ to, label }) => (
                  <NavLink
                    key={to}
                    to={to}
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }) =>
                      cn(
                        'rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                        isActive
                          ? 'bg-muted text-fg'
                          : 'text-muted-fg hover:bg-muted hover:text-fg',
                      )
                    }
                  >
                    {label}
                  </NavLink>
                ))}
              </>
            )}
            <div className="pt-2 border-t border-border">
              <UserMenu />
            </div>
          </div>
        )}
      </header>

      {/* Page content */}
      <main className="flex-1">
        <Outlet />
      </main>

      <ChatWidget />

      {/* Footer */}
      <footer className="border-t border-border bg-card">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2 text-sm text-muted-fg">
              <BookOpen size={16} className="text-primary" />
              <span>{t('footer.tagline')}</span>
            </div>
            <p className="text-xs text-muted-fg">{t('footer.copyright')}</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
