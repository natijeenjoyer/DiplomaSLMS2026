import { IsNumber, IsOptional } from 'class-validator';

export class UpdateSettingsDto {
  @IsOptional()
  @IsNumber()
  loan_period_days?: number;

  @IsOptional()
  @IsNumber()
  max_books_per_user?: number;

  @IsOptional()
  @IsNumber()
  max_renewals?: number;

  @IsOptional()
  @IsNumber()
  fine_rate_per_day_kzt?: number;

  @IsOptional()
  @IsNumber()
  reservation_ready_ttl_hours?: number;
}
