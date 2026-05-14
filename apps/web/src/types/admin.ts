export interface AdminStats {
  totalBooks: number;
  totalUsers: number;
  activeLoans: number;
  overdueLoans: number;
  totalReservations: number;
  dailyCheckouts: Array<{ date: string; count: number }>;
  topCategories: Array<{ categoryId: string; name: string; loanCount: number }>;
}

export interface AdminUser {
  id: string;
  email: string;
  fullName: string;
  role: 'STUDENT' | 'LIBRARIAN' | 'ADMIN';
  isActive: boolean;
  language: string;
  theme: string;
  createdAt: string;
  updatedAt: string;
}

export interface AuditLog {
  id: string;
  actorId: string | null;
  entity: string;
  entityId: string | null;
  action: string;
  meta: Record<string, unknown> | null;
  createdAt: string;
  updatedAt: string;
}

export interface AdminSettings {
  loan_period_days?: number;
  max_books_per_user?: number;
  max_renewals?: number;
  fine_rate_per_day_kzt?: number;
  reservation_ready_ttl_hours?: number;
  [key: string]: unknown;
}
