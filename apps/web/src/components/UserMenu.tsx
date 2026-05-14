import * as AvatarPrimitive from '@radix-ui/react-avatar';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { BookOpen, LogOut, Settings, Shield, User } from 'lucide-react';
import { type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';
import { useAuthStore } from '@/stores/auth.store';

function UserAvatar({ name }: { name: string }) {
  const initials = name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
  return (
    <AvatarPrimitive.Root className="h-8 w-8 rounded-full overflow-hidden">
      <AvatarPrimitive.Fallback className="flex h-full w-full items-center justify-center bg-primary text-primary-fg text-xs font-semibold">
        {initials}
      </AvatarPrimitive.Fallback>
    </AvatarPrimitive.Root>
  );
}

function MenuItem({
  icon: Icon,
  label,
  onSelect,
  className,
}: {
  icon: typeof User;
  label: string;
  onSelect: () => void;
  className?: string;
}) {
  return (
    <DropdownMenu.Item
      onSelect={onSelect}
      className={cn(
        'flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-sm outline-none hover:bg-muted',
        className,
      )}
    >
      <Icon size={15} />
      {label}
    </DropdownMenu.Item>
  );
}

function MenuContent({ children }: { children: ReactNode }) {
  return (
    <DropdownMenu.Content
      align="end"
      sideOffset={4}
      className="z-50 w-52 rounded-xl border border-border bg-card p-1 shadow-lg"
    >
      {children}
    </DropdownMenu.Content>
  );
}

export function UserMenu() {
  const { user, clearAuth } = useAuthStore();
  const navigate = useNavigate();
  const { t } = useTranslation('common');

  async function handleLogout() {
    try {
      await api.post('/api/auth/logout', {}, { withCredentials: true });
    } catch {
      // Always clear locally, even if the server call fails
    }
    clearAuth();
    navigate('/');
  }

  if (!user) {
    return (
      <div className="flex items-center gap-2">
        <Button variant="ghost" size="sm" asChild>
          <Link to="/login">{t('actions.signIn')}</Link>
        </Button>
        <Button size="sm" asChild>
          <Link to="/register">{t('actions.register')}</Link>
        </Button>
      </div>
    );
  }

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <button
          className="rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 ring-offset-bg"
          aria-label={t('aria.userMenu')}
        >
          <UserAvatar name={user.fullName} />
        </button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <MenuContent>
          <div className="px-3 py-2 text-sm">
            <p className="font-medium truncate">{user.fullName}</p>
            <p className="text-muted-fg text-xs truncate">{user.email}</p>
          </div>
          <DropdownMenu.Separator className="my-1 h-px bg-border" />
          <MenuItem icon={User} label={t('nav.myLibrary')} onSelect={() => navigate('/me')} />
          {(user.role === 'LIBRARIAN' || user.role === 'ADMIN') && (
            <MenuItem icon={BookOpen} label={t('nav.librarian')} onSelect={() => navigate('/librarian')} />
          )}
          {user.role === 'ADMIN' && (
            <MenuItem icon={Shield} label={t('nav.admin')} onSelect={() => navigate('/admin')} />
          )}
          <DropdownMenu.Separator className="my-1 h-px bg-border" />
          <MenuItem icon={Settings} label={t('actions.settings')} onSelect={() => navigate('/me')} />
          <DropdownMenu.Separator className="my-1 h-px bg-border" />
          <MenuItem
            icon={LogOut}
            label={t('actions.signOut')}
            onSelect={() => {
              handleLogout().catch(() => toast.error('Logout failed'));
            }}
            className="text-red-600 hover:text-red-600"
          />
        </MenuContent>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
