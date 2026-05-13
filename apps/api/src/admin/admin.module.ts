import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { AdminController } from './admin.controller';
import { AuditInterceptor } from './interceptors/audit.interceptor';
import { AdminSettingsService } from './services/admin-settings.service';
import { AdminUsersService } from './services/admin-users.service';
import { AuditService } from './services/audit.service';
import { ReportsService } from './services/reports.service';
import { StatsService } from './services/stats.service';

@Module({
  imports: [AuthModule],
  controllers: [AdminController],
  providers: [
    StatsService,
    AdminUsersService,
    AdminSettingsService,
    AuditService,
    ReportsService,
    AuditInterceptor,
  ],
  exports: [AuditInterceptor],
})
export class AdminModule {}
