import { Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { Role } from '@prisma/client';
import { Roles } from '../auth/decorators/roles.decorator';
import { JobsService } from './jobs.service';

@Controller('admin/jobs')
export class JobsController {
  constructor(private readonly jobs: JobsService) {}

  @Post('loans-daily/run')
  @HttpCode(HttpStatus.OK)
  @Roles(Role.ADMIN)
  runLoansDailyJob() {
    return this.jobs.runLoansDailyJob();
  }
}
