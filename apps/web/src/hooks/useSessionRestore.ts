import { useEffect } from 'react';
import { api } from '@/lib/api';
import { useAuthStore, type AuthUser } from '@/stores/auth.store';

export function useSessionRestore() {
  const setAuth = useAuthStore((s) => s.setAuth);
  const clearAuth = useAuthStore((s) => s.clearAuth);

  useEffect(() => {
    const { accessToken } = useAuthStore.getState();
    if (!accessToken) return;

    // Validate the persisted token; refresh interceptor handles expiry transparently
    api
      .get<AuthUser>('/api/auth/me')
      .then(({ data }) => setAuth({ accessToken, user: data }))
      .catch(() => clearAuth());
  }, [setAuth, clearAuth]);
}
