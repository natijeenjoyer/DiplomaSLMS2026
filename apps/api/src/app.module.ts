import { Module } from '@nestjs/common';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AdminModule } from './admin/admin.module';
import { AuditInterceptor } from './admin/interceptors/audit.interceptor';
import { AuthModule } from './auth/auth.module';
import { BooksModule } from './books/books.module';
import { EmailModule } from './email/email.module';
import { CategoriesModule } from './categories/categories.module';
import { FinesModule } from './fines/fines.module';
import { JobsModule } from './jobs/jobs.module';
import { LoansModule } from './loans/loans.module';
import { ReservationsModule } from './reservations/reservations.module';
import { SettingsModule } from './settings/settings.module';
import { JwtAuthGuard } from './auth/guards/jwt-auth.guard';
import { RolesGuard } from './auth/guards/roles.guard';
import { PrismaModule } from './prisma/prisma.module';
import { RedisModule } from './redis/redis.module';

@Module({
  imports: [
    PrismaModule,
    RedisModule,
    SettingsModule,
    EmailModule,
    AuthModule,
    BooksModule,
    CategoriesModule,
    LoansModule,
    ReservationsModule,
    FinesModule,
    JobsModule,
    AdminModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    { provide: APP_INTERCEPTOR, useClass: AuditInterceptor },
  ],
})
export class AppModule {}
