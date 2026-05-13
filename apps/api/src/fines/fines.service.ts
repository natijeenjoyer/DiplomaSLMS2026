import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { FineStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ListFinesQueryDto } from './dto/list-fines-query.dto';

const FINE_SELECT = {
  id: true,
  loanId: true,
  userId: true,
  amount: true,
  currency: true,
  paidAt: true,
  status: true,
  createdAt: true,
  updatedAt: true,
  user: { select: { id: true, email: true, fullName: true } },
  loan: {
    select: {
      id: true,
      dueAt: true,
      returnedAt: true,
      book: { select: { id: true, isbn: true, title: true } },
    },
  },
} satisfies Prisma.FineSelect;

@Injectable()
export class FinesService {
  constructor(private prisma: PrismaService) {}

  async findAll(query: ListFinesQueryDto) {
    const { userId, status, page = 1, pageSize = 20 } = query;
    const skip = (page - 1) * pageSize;
    const where: Prisma.FineWhereInput = {};
    if (userId) where.userId = userId;
    if (status) where.status = status;

    const [data, total] = await Promise.all([
      this.prisma.fine.findMany({
        where,
        select: FINE_SELECT,
        orderBy: { createdAt: 'desc' },
        skip,
        take: pageSize,
      }),
      this.prisma.fine.count({ where }),
    ]);
    return { data, meta: { total, page, pageSize, totalPages: Math.ceil(total / pageSize) } };
  }

  async findMine(userId: string, query: ListFinesQueryDto) {
    return this.findAll({ ...query, userId });
  }

  async pay(id: string) {
    const fine = await this.findFineOrFail(id);
    if (fine.status !== FineStatus.PENDING) {
      throw new BadRequestException(`Fine is already ${fine.status}`);
    }
    return this.prisma.fine.update({
      where: { id },
      data: { status: FineStatus.PAID, paidAt: new Date() },
      select: FINE_SELECT,
    });
  }

  async waive(id: string, reason: string) {
    const fine = await this.findFineOrFail(id);
    if (fine.status !== FineStatus.PENDING) {
      throw new BadRequestException(`Fine is already ${fine.status}`);
    }
    // reason stored in an audit log in Task 6; for now just waive
    void reason;
    return this.prisma.fine.update({
      where: { id },
      data: { status: FineStatus.WAIVED },
      select: FINE_SELECT,
    });
  }

  private async findFineOrFail(id: string) {
    const fine = await this.prisma.fine.findUnique({ where: { id } });
    if (!fine) throw new NotFoundException(`Fine ${id} not found`);
    return fine;
  }
}
