import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  Res,
} from '@nestjs/common';
import { Role } from '@prisma/client';
import type { Response } from 'express';
import { Roles } from '../auth/decorators/roles.decorator';
import { AdminSettingsService } from './services/admin-settings.service';
import { AdminUsersService } from './services/admin-users.service';
import { AuditService } from './services/audit.service';
import { ReportsService } from './services/reports.service';
import { StatsService } from './services/stats.service';
import { CreateAdminUserDto } from './dto/create-admin-user.dto';
import { ListAdminUsersQueryDto } from './dto/list-admin-users-query.dto';
import { ListAuditLogQueryDto } from './dto/list-audit-log-query.dto';
import { UpdateAdminUserDto } from './dto/update-admin-user.dto';
import { UpdateSettingsDto } from './dto/update-settings.dto';

@Controller('admin')
@Roles(Role.ADMIN)
export class AdminController {
  constructor(
    private stats: StatsService,
    private adminUsers: AdminUsersService,
    private adminSettings: AdminSettingsService,
    private auditService: AuditService,
    private reports: ReportsService,
  ) {}

  // ── Stats ──────────────────────────────────────────────────────────────────

  @Get('stats')
  getStats() {
    return this.stats.getStats();
  }

  // ── Users ──────────────────────────────────────────────────────────────────

  @Get('users')
  @Roles(Role.LIBRARIAN, Role.ADMIN)
  listUsers(@Query() query: ListAdminUsersQueryDto) {
    return this.adminUsers.findAll(query);
  }

  @Post('users')
  createUser(@Body() dto: CreateAdminUserDto) {
    return this.adminUsers.create(dto);
  }

  @Patch('users/:id')
  updateUser(@Param('id') id: string, @Body() dto: UpdateAdminUserDto) {
    return this.adminUsers.update(id, dto);
  }

  @Post('users/:id/reset-password')
  @HttpCode(HttpStatus.OK)
  resetPassword(@Param('id') id: string) {
    return this.adminUsers.resetPassword(id);
  }

  // ── Settings ───────────────────────────────────────────────────────────────

  @Get('settings')
  getSettings() {
    return this.adminSettings.findAll();
  }

  @Patch('settings')
  updateSettings(@Body() dto: UpdateSettingsDto) {
    return this.adminSettings.update(dto);
  }

  // ── Audit log ──────────────────────────────────────────────────────────────

  @Get('audit-log')
  getAuditLog(@Query() query: ListAuditLogQueryDto) {
    return this.auditService.findAll(query);
  }

  // ── Reports ────────────────────────────────────────────────────────────────

  @Get('reports/loans.csv')
  exportLoans(
    @Res() res: Response,
    @Query('userId') userId?: string,
    @Query('bookId') bookId?: string,
    @Query('status') status?: string,
  ) {
    return this.reports.exportLoans(res, { userId, bookId, status });
  }

  @Get('reports/fines.csv')
  exportFines(
    @Res() res: Response,
    @Query('userId') userId?: string,
    @Query('status') status?: string,
  ) {
    return this.reports.exportFines(res, { userId, status });
  }

  @Get('reports/popular-books.csv')
  exportPopularBooks(@Res() res: Response) {
    return this.reports.exportPopularBooks(res);
  }
}
