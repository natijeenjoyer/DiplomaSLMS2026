import { IsString, MinLength } from 'class-validator';

export class WaiveFineDto {
  @IsString()
  @MinLength(1)
  reason: string;
}
