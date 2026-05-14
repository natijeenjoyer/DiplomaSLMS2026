export interface LoanBook {
  id: string;
  isbn: string;
  title: string;
  authors: string[];
}

export type LoanStatus = 'ACTIVE' | 'OVERDUE' | 'RETURNED';

export interface LoanUser {
  id: string;
  email: string;
  fullName: string;
}

export interface Loan {
  id: string;
  userId: string;
  bookId: string;
  checkedOutAt: string;
  dueAt: string;
  returnedAt: string | null;
  renewedCount: number;
  status: LoanStatus;
  createdAt: string;
  book: LoanBook;
  user?: LoanUser;
}

export type ReservationStatus = 'PENDING' | 'READY' | 'FULFILLED' | 'CANCELLED';

export interface Reservation {
  id: string;
  userId: string;
  bookId: string;
  status: ReservationStatus;
  readyAt: string | null;
  createdAt: string;
  book: LoanBook;
  position: number | null;
}

export type FineStatus = 'PENDING' | 'PAID' | 'WAIVED';

export interface Fine {
  id: string;
  loanId: string;
  userId: string;
  amount: number;
  currency: string;
  paidAt: string | null;
  status: FineStatus;
  createdAt: string;
  loan: {
    id: string;
    dueAt: string;
    returnedAt: string | null;
    book: { id: string; isbn: string; title: string };
  };
}

export interface PaginatedResponse<T> {
  data: T[];
  meta: {
    total: number;
    page: number;
    pageSize: number;
    totalPages: number;
  };
}
