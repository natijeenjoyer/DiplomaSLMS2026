import { Navigate, Outlet } from 'react-router-dom';
import { useAuthStore, type AuthUser } from '@/stores/auth.store';

interface RoleRouteProps {
  roles: AuthUser['role'][];
}

export function RoleRoute({ roles }: RoleRouteProps) {
  const user = useAuthStore((s) => s.user);
  if (!user || !roles.includes(user.role)) {
    return <Navigate to="/" replace />;
  }
  return <Outlet />;
}
