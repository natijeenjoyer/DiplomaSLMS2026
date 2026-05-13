import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { JobsService } from './jobs.service';

@Processor('loans-daily')
export class LoansDailyProcessor extends WorkerHost {
  private readonly logger = new Logger(LoansDailyProcessor.name);

  constructor(private readonly jobsService: JobsService) {
    super();
  }

  async process(): Promise<void> {
    this.logger.log('Running scheduled loans-daily job');
    try {
      await this.jobsService.runScheduled();
    } catch (err) {
      this.logger.error('loans-daily job failed', err instanceof Error ? err.stack : String(err));
      throw err;
    }
  }
}
