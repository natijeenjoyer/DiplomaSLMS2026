import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { AuthUser } from '../auth/decorators/current-user.decorator';
import { CreateReservationDto } from './dto/create-reservation.dto';
import { ListReservationsQueryDto } from './dto/list-reservations-query.dto';

const RESERVATION_SELECT = {
  id: true,
  userId: true,
  bookId: true,
  status: true,
  readyAt: true,
  createdAt: true,
  updatedAt: true,
  book: { select: { id: true, isbn: true, title: true, authors: true } },
  user: { select: { id: true, email: true, fullName: true } },
} satisfies Prisma.ReservationSelect;

@Injectable()
export class ReservationsService {
  constructor(private prisma: PrismaService) {}

  // ── Create ─────────────────────────────────────────────────────────────────

  async create(dto: CreateReservationDto, caller: AuthUser) {
    const book = await this.prisma.book.findUnique({ where: { id: dto.bookId } });
    if (!book) throw new NotFoundException(`Book ${dto.bookId} not found`);

    if (book.availableCopies > 0) {
      throw new BadRequestException(
        'Book is currently available — please borrow it instead of reserving',
      );
    }

    // Idempotency: return existing PENDING reservation
    const existing = await this.prisma.reservation.findFirst({
      where: { userId: caller.id, bookId: dto.bookId, status: 'PENDING' },
      select: RESERVATION_SELECT,
    });
    if (existing) {
      return { ...existing, position: await this.computePosition(existing.id, dto.bookId) };
    }

    const reservation = await this.prisma.reservation.create({
      data: { userId: caller.id, bookId: dto.bookId },
      select: RESERVATION_SELECT,
    });
    return { ...reservation, position: await this.computePosition(reservation.id, dto.bookId) };
  }

  // ── Cancel ─────────────────────────────────────────────────────────────────

  async cancel(id: string, caller: AuthUser) {
    const reservation = await this.prisma.reservation.findUnique({ where: { id } });
    if (!reservation) throw new NotFoundException(`Reservation ${id} not found`);

    if (caller.role === Role.STUDENT && reservation.userId !== caller.id) {
      throw new ForbiddenException('Access denied');
    }
    if (reservation.status === 'CANCELLED' || reservation.status === 'EXPIRED') {
      throw new BadRequestException(`Reservation is already ${reservation.status}`);
    }

    return this.prisma.reservation.update({
      where: { id },
      data: { status: 'CANCELLED' },
      select: RESERVATION_SELECT,
    });
  }

  // ── List (my) ──────────────────────────────────────────────────────────────

  async findMine(userId: string, query: ListReservationsQueryDto) {
    const { bookId, status, page = 1, pageSize = 20 } = query;
    const skip = (page - 1) * pageSize;
    const where: Prisma.ReservationWhereInput = { userId };
    if (bookId) where.bookId = bookId;
    if (status) where.status = status;

    const [items, total] = await Promise.all([
      this.prisma.reservation.findMany({
        where,
        select: RESERVATION_SELECT,
        orderBy: { createdAt: 'desc' },
        skip,
        take: pageSize,
      }),
      this.prisma.reservation.count({ where }),
    ]);

    const data = await Promise.all(
      items.map(async (r) =>
        r.status === 'PENDING'
          ? { ...r, position: await this.computePosition(r.id, r.bookId) }
          : { ...r, position: null },
      ),
    );
    return { data, meta: { total, page, pageSize, totalPages: Math.ceil(total / pageSize) } };
  }

  // ── List (staff) ───────────────────────────────────────────────────────────

  async findAll(query: ListReservationsQueryDto) {
    const { userId, bookId, status, page = 1, pageSize = 20 } = query;
    const skip = (page - 1) * pageSize;
    const where: Prisma.ReservationWhereInput = {};
    if (userId) where.userId = userId;
    if (bookId) where.bookId = bookId;
    if (status) where.status = status;

    const [data, total] = await Promise.all([
      this.prisma.reservation.findMany({
        where,
        select: RESERVATION_SELECT,
        orderBy: { createdAt: 'desc' },
        skip,
        take: pageSize,
      }),
      this.prisma.reservation.count({ where }),
    ]);
    return { data, meta: { total, page, pageSize, totalPages: Math.ceil(total / pageSize) } };
  }

  // ── Position ───────────────────────────────────────────────────────────────

  private async computePosition(reservationId: string, bookId: string): Promise<number> {
    type Row = { count: bigint };
    const [row] = await this.prisma.$queryRaw<Row[]>`
      SELECT COUNT(*) AS count
      FROM reservations
      WHERE "bookId" = ${bookId}
        AND status = 'PENDING'
        AND "createdAt" < (
          SELECT "createdAt" FROM reservations WHERE id = ${reservationId}
        )
    `;
    return Number(row.count) + 1;
  }
}
