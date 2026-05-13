import { BullModule } from '@nestjs/bullmq';
import { Module, OnModuleInit } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import type { Queue } from 'bullmq';
import { AuthModule } from '../auth/auth.module';
import { JobsController } from './jobs.controller';
import { JobsService } from './jobs.service';
import { LoansDailyProcessor } from './loans-daily.processor';

@Module({
  imports: [
    AuthModule,
    BullModule.forRootAsync({
      useFactory: () => ({
        connection: { url: process.env.REDIS_URL ?? 'redis://localhost:6379' },
      }),
    }),
    BullModule.registerQueue({ name: 'loans-daily' }),
  ],
  controllers: [JobsController],
  providers: [JobsService, LoansDailyProcessor],
  exports: [JobsService],
})
export class JobsModule implements OnModuleInit {
  constructor(@InjectQueue('loans-daily') private readonly queue: Queue) {}

  async onModuleInit() {
    const cron = process.env.JOBS_DAILY_CRON ?? '0 2 * * *';
    // Remove any stale repeatable job from previous deploys before re-adding
    const repeatables = await this.queue.getRepeatableJobs();
    for (const job of repeatables) {
      if (job.name === 'run') {
        await this.queue.removeRepeatableByKey(job.key);
      }
    }
    await this.queue.add(
      'run',
      {},
      {
        repeat: { pattern: cron },
        jobId: 'loans-daily-cron',
      },
    );
  }
}
