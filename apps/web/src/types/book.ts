export interface BookCategory {
  id: string;
  nameKk: string;
  nameRu: string;
  nameEn: string;
}

export interface Book {
  id: string;
  isbn: string;
  title: string;
  authors: string[];
  publisher: string | null;
  year: number | null;
  language: string;
  categoryId: string;
  tags: string[];
  coverUrl: string | null;
  description: string | null;
  totalCopies: number;
  availableCopies: number;
  location: string | null;
  createdAt: string;
  updatedAt: string;
  category: BookCategory;
}

export interface Category {
  id: string;
  nameKk: string;
  nameRu: string;
  nameEn: string;
  parentId: string | null;
}

export interface PaginatedBooks {
  data: Book[];
  meta: {
    total: number;
    page: number;
    pageSize: number;
    totalPages: number;
  };
}
