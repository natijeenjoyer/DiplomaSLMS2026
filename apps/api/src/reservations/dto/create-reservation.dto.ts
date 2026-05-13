import { IsString } from 'class-validator';

export class CreateReservationDto {
  @IsString()
  bookId: string;
}
