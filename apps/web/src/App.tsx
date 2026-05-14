import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import { RoleRoute } from '@/components/RoleRoute';
import { AppShell } from '@/layouts/AppShell';
import { AdminDashboard } from '@/routes/admin/AdminDashboard';
import { ForgotPasswordPage } from '@/routes/auth/ForgotPasswordPage';
import { LoginPage } from '@/routes/auth/LoginPage';
import { RegisterPage } from '@/routes/auth/RegisterPage';
import { ResetPasswordPage } from '@/routes/auth/ResetPasswordPage';
import { BookDetailPage } from '@/routes/BookDetailPage';
import { CatalogPage } from '@/routes/CatalogPage';
import { HomePage } from '@/routes/HomePage';
import { LibrarianDashboard } from '@/routes/librarian/LibrarianDashboard';
import { MyFinesPage } from '@/routes/reader/MyFinesPage';
import { MyHistoryPage } from '@/routes/reader/MyHistoryPage';
import { MyLoansPage } from '@/routes/reader/MyLoansPage';
import { MyReservationsPage } from '@/routes/reader/MyReservationsPage';
import { MePage } from '@/routes/reader/MePage';

export function App() {
  const { i18n } = useTranslation();

  // Keep <html lang> in sync with the active i18n language
  useEffect(() => {
    document.documentElement.lang = i18n.language;
  }, [i18n.language]);

  return (
    <BrowserRouter>
      <Routes>
        <Route element={<AppShell />}>
          {/* Public */}
          <Route path="/" element={<HomePage />} />
          <Route path="/catalog" element={<CatalogPage />} />
          <Route path="/books/:id" element={<BookDetailPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />

          {/* Reader — requires auth */}
          <Route element={<ProtectedRoute />}>
            <Route path="/me" element={<MePage />} />
            <Route path="/me/loans" element={<MyLoansPage />} />
            <Route path="/me/history" element={<MyHistoryPage />} />
            <Route path="/me/reservations" element={<MyReservationsPage />} />
            <Route path="/me/fines" element={<MyFinesPage />} />
          </Route>

          {/* Librarian */}
          <Route element={<RoleRoute roles={['LIBRARIAN', 'ADMIN']} />}>
            <Route path="/librarian" element={<LibrarianDashboard />} />
          </Route>

          {/* Admin */}
          <Route element={<RoleRoute roles={['ADMIN']} />}>
            <Route path="/admin" element={<AdminDashboard />} />
          </Route>

          {/* Fallback */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
