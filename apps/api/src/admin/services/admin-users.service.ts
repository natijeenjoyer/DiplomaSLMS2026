import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { AuthService } from '../../auth/auth.service';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateAdminUserDto } from '../dto/create-admin-user.dto';
import { ListAdminUsersQueryDto } from '../dto/list-admin-users-query.dto';
import { UpdateAdminUserDto } from '../dto/update-admin-user.dto';

const USER_SELECT = {
  id: true,
  email: true,
  fullName: true,
  role: true,
  isActive: true,
  language: true,
  theme: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.UserSelect;

@Injectable()
export class AdminUsersService {
  private readonly bcryptCost: number;

  constructor(
    private prisma: PrismaService,
    private auth: AuthService,
  ) {
    this.bcryptCost = Number(process.env.BCRYPT_COST ?? 12);
  }

  async findAll(query: ListAdminUsersQueryDto) {
    const { q, role, isActive, page = 1, pageSize = 20 } = query;
    const skip = (page - 1) * pageSize;

    const where: Prisma.UserWhereInput = {};
    if (role !== undefined) where.role = role;
    if (isActive !== undefined) where.isActive = isActive;
    if (q) {
      where.OR = [
        { email: { contains: q, mode: 'insensitive' } },
        { fullName: { contains: q, mode: 'insensitive' } },
      ];
    }

    const [data, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        select: USER_SELECT,
        orderBy: { createdAt: 'desc' },
        skip,
        take: pageSize,
      }),
      this.prisma.user.count({ where }),
    ]);

    return { data, meta: { total, page, pageSize, totalPages: Math.ceil(total / pageSize) } };
  }

  async create(dto: CreateAdminUserDto) {
    const existing = await this.prisma.user.findUnique({ where: { email: dto.email } });
    if (existing) throw new ConflictException('Email already in use');

    const passwordHash = await bcrypt.hash(dto.password, this.bcryptCost);
    return this.prisma.user.create({
      data: { email: dto.email, passwordHash, fullName: dto.fullName, role: dto.role },
      select: USER_SELECT,
    });
  }

  async update(id: string, dto: UpdateAdminUserDto) {
    await this.findOrFail(id);
    return this.prisma.user.update({ where: { id }, data: dto, select: USER_SELECT });
  }

  async resetPassword(id: string) {
    await this.findOrFail(id);
    const resetToken = await this.auth.generateResetToken(id);
    return { resetToken };
  }

  private async findOrFail(id: string) {
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) throw new NotFoundException(`User ${id} not found`);
    return user;
  }
}
