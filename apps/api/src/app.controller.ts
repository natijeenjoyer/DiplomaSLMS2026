import { Controller, Get } from '@nestjs/common';
import { AppService } from './app.service';
import { Public } from './auth/decorators/public.decorator';

@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get()
  getHello(): string {
    return this.appService.getHello();
  }

  // Liveness probe used by Railway. Intentionally does not touch Postgres or
  // Redis — a healthy "the Node process is up and accepting traffic" signal is
  // all we need; deeper readiness checks would cause false negatives during
  // transient infra blips.
  @Public()
  @Get('health')
  health(): { status: 'ok' } {
    return { status: 'ok' };
  }
}
