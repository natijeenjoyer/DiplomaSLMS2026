import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import * as Papa from 'papaparse';
import { PrismaService } from '../prisma/prisma.service';
import { CreateBookDto } from './dto/create-book.dto';
import { ListBooksQueryDto } from './dto/list-books-query.dto';
import { UpdateBookDto } from './dto/update-book.dto';

const BOOK_SELECT = {
  id: true,
  isbn: true,
  title: true,
  authors: true,
  publisher: true,
  year: true,
  language: true,
  categoryId: true,
  tags: true,
  coverUrl: true,
  description: true,
  totalCopies: true,
  availableCopies: true,
  location: true,
  createdAt: true,
  updatedAt: true,
  category: { select: { id: true, nameKk: true, nameRu: true, nameEn: true } },
} satisfies Prisma.BookSelect;

@Injectable()
export class BooksService {
  constructor(private prisma: PrismaService) {}

  // ── List / search ──────────────────────────────────────────────────────────

  async findAll(query: ListBooksQueryDto) {
    const { q, categoryId, language, available, page = 1, pageSize = 20, sort = 'newest' } = query;
    const skip = (page - 1) * pageSize;

    const where: Prisma.BookWhereInput = {};
    if (categoryId) where.categoryId = categoryId;
    if (language) where.language = language;
    if (available === true) where.availableCopies = { gt: 0 };
    if (available === false) where.availableCopies = 0;

    // Full-text search bypasses Prisma's query builder — use $queryRaw for the
    // FTS filter then feed the returned ids into a standard findMany for type safety.
    if (q?.trim()) {
      const tsQuery = q
        .trim()
        .split(/\s+/)
        .map((w) => w.replace(/[^\w]/g, ''))
        .filter(Boolean)
        .join(' & ');

      if (!tsQuery) {
        return this.paginatedFindMany(where, skip, pageSize, sort);
      }

      type IdRow = { id: string };
      const rows = await this.prisma.$queryRaw<IdRow[]>`
        SELECT id FROM books
        WHERE search_vector @@ plainto_tsquery('simple'::regconfig, ${q.trim()})
        ${categoryId ? Prisma.sql`AND "categoryId" = ${categoryId}` : Prisma.empty}
        ${language ? Prisma.sql`AND language = ${language}` : Prisma.empty}
        ${available === true ? Prisma.sql`AND "availableCopies" > 0` : Prisma.empty}
        ${available === false ? Prisma.sql`AND "availableCopies" = 0` : Prisma.empty}
        ORDER BY ts_rank(search_vector, plainto_tsquery('simple'::regconfig, ${q.trim()})) DESC
        LIMIT ${pageSize} OFFSET ${skip}
      `;

      type CountRow = { count: bigint };
      const [countRow] = await this.prisma.$queryRaw<CountRow[]>`
        SELECT COUNT(*) AS count FROM books
        WHERE search_vector @@ plainto_tsquery('simple'::regconfig, ${q.trim()})
        ${categoryId ? Prisma.sql`AND "categoryId" = ${categoryId}` : Prisma.empty}
        ${language ? Prisma.sql`AND language = ${language}` : Prisma.empty}
        ${available === true ? Prisma.sql`AND "availableCopies" > 0` : Prisma.empty}
        ${available === false ? Prisma.sql`AND "availableCopies" = 0` : Prisma.empty}
      `;

      const ids = rows.map((r) => r.id);
      const books = await this.prisma.book.findMany({
        where: { id: { in: ids } },
        select: BOOK_SELECT,
        orderBy: ids.length ? undefined : { createdAt: 'desc' },
      });

      // Preserve FTS rank order
      const ordered = ids.map((id) => books.find((b) => b.id === id)).filter(Boolean);

      const total = Number(countRow.count);
      return {
        data: ordered,
        meta: { total, page, pageSize, totalPages: Math.ceil(total / pageSize) },
      };
    }

    return this.paginatedFindMany(where, skip, pageSize, sort);
  }

  private async paginatedFindMany(
    where: Prisma.BookWhereInput,
    skip: number,
    pageSize: number,
    sort: 'newest' | 'title' | 'year' = 'newest',
  ) {
    const orderBy: Prisma.BookOrderByWithRelationInput =
      sort === 'title'
        ? { title: 'asc' }
        : sort === 'year'
          ? { year: 'desc' }
          : { createdAt: 'desc' };

    const [data, total] = await Promise.all([
      this.prisma.book.findMany({
        where,
        select: BOOK_SELECT,
        orderBy,
        skip,
        take: pageSize,
      }),
      this.prisma.book.count({ where }),
    ]);

    const page = Math.floor(skip / pageSize) + 1;
    return { data, meta: { total, page, pageSize, totalPages: Math.ceil(total / pageSize) } };
  }

  // ── Single book ────────────────────────────────────────────────────────────

  async findOne(id: string) {
    const book = await this.prisma.book.findUnique({ where: { id }, select: BOOK_SELECT });
    if (!book) throw new NotFoundException(`Book ${id} not found`);
    return book;
  }

  // ── Create ─────────────────────────────────────────────────────────────────

  async create(dto: CreateBookDto) {
    await this.assertIsbnFree(dto.isbn);
    await this.assertCategoryExists(dto.categoryId);

    return this.prisma.book.create({
      data: {
        isbn: dto.isbn,
        title: dto.title,
        authors: dto.authors,
        publisher: dto.publisher,
        year: dto.year,
        language: dto.language,
        categoryId: dto.categoryId,
        tags: dto.tags ?? [],
        coverUrl: dto.coverUrl,
        description: dto.description,
        totalCopies: dto.totalCopies ?? 1,
        availableCopies: dto.totalCopies ?? 1,
        location: dto.location,
      },
      select: BOOK_SELECT,
    });
  }

  // ── Update ─────────────────────────────────────────────────────────────────

  async update(id: string, dto: UpdateBookDto) {
    await this.findOne(id);
    if (dto.isbn) await this.assertIsbnFree(dto.isbn, id);
    if (dto.categoryId) await this.assertCategoryExists(dto.categoryId);

    return this.prisma.book.update({
      where: { id },
      data: {
        ...(dto.isbn !== undefined && { isbn: dto.isbn }),
        ...(dto.title !== undefined && { title: dto.title }),
        ...(dto.authors !== undefined && { authors: dto.authors }),
        ...(dto.publisher !== undefined && { publisher: dto.publisher }),
        ...(dto.year !== undefined && { year: dto.year }),
        ...(dto.language !== undefined && { language: dto.language }),
        ...(dto.categoryId !== undefined && { categoryId: dto.categoryId }),
        ...(dto.tags !== undefined && { tags: dto.tags }),
        ...(dto.coverUrl !== undefined && { coverUrl: dto.coverUrl }),
        ...(dto.description !== undefined && { description: dto.description }),
        ...(dto.location !== undefined && { location: dto.location }),
        ...(dto.totalCopies !== undefined && { totalCopies: dto.totalCopies }),
      },
      select: BOOK_SELECT,
    });
  }

  // ── Delete ─────────────────────────────────────────────────────────────────

  async remove(id: string) {
    await this.findOne(id);
    try {
      await this.prisma.book.delete({ where: { id } });
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2003') {
        throw new BadRequestException('Cannot delete a book that has active loans or reservations');
      }
      throw err;
    }
    return { message: 'Book deleted' };
  }

  // ── Bulk import ────────────────────────────────────────────────────────────

  async bulkImport(buffer: Buffer, mode: 'skip' | 'upsert' = 'skip') {
    const text = buffer.toString('utf-8');
    const { data, errors } = Papa.parse<Record<string, string>>(text, {
      header: true,
      skipEmptyLines: true,
    });

    if (errors.length) {
      throw new BadRequestException(`CSV parse errors: ${errors.map((e) => e.message).join('; ')}`);
    }

    let created = 0;
    let skipped = 0;
    let updated = 0;
    const failures: Array<{ row: number; isbn: string; reason: string }> = [];

    for (let i = 0; i < data.length; i++) {
      const row = data[i];
      const rowNum = i + 2; // 1-based + header row

      const isbn = row['isbn']?.trim();
      if (!isbn) {
        failures.push({ row: rowNum, isbn: '', reason: 'Missing isbn' });
        continue;
      }

      try {
        const existing = await this.prisma.book.findUnique({ where: { isbn } });

        if (existing && mode === 'skip') {
          skipped++;
          continue;
        }

        const payload = this.rowToBookPayload(row);

        if (existing && mode === 'upsert') {
          await this.prisma.book.update({ where: { isbn }, data: payload });
          updated++;
        } else {
          await this.prisma.book.create({
            data: { ...payload, availableCopies: payload.totalCopies ?? 1 },
          });
          created++;
        }
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        failures.push({ row: rowNum, isbn, reason: message });
      }
    }

    return { created, updated, skipped, failures };
  }

  // ── Helpers ────────────────────────────────────────────────────────────────

  private rowToBookPayload(row: Record<string, string>) {
    const totalCopies = row['totalCopies'] ? Number(row['totalCopies']) : 1;
    return {
      isbn: row['isbn'].trim(),
      title: row['title']?.trim() ?? '',
      authors: row['authors']
        ? row['authors']
            .split(';')
            .map((a) => a.trim())
            .filter(Boolean)
        : [],
      publisher: row['publisher']?.trim() || undefined,
      year: row['year'] ? Number(row['year']) : undefined,
      language: row['language']?.trim() || 'en',
      categoryId: row['categoryId']?.trim() ?? '',
      tags: row['tags']
        ? row['tags']
            .split(';')
            .map((t) => t.trim())
            .filter(Boolean)
        : [],
      coverUrl: row['coverUrl']?.trim() || undefined,
      description: row['description']?.trim() || undefined,
      totalCopies,
      location: row['location']?.trim() || undefined,
    };
  }

  private async assertIsbnFree(isbn: string, excludeId?: string) {
    const existing = await this.prisma.book.findUnique({ where: { isbn } });
    if (existing && existing.id !== excludeId) {
      throw new ConflictException(`ISBN ${isbn} already exists`);
    }
  }

  private async assertCategoryExists(categoryId: string) {
    const cat = await this.prisma.category.findUnique({ where: { id: categoryId } });
    if (!cat) throw new BadRequestException(`Category ${categoryId} not found`);
  }
}
