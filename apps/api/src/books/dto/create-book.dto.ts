import { Transform } from 'class-transformer';
import {
  IsArray,
  IsInt,
  IsOptional,
  IsString,
  IsUrl,
  Matches,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class CreateBookDto {
  @IsString()
  @Matches(/^(?=(?:\D*\d){10}(?:(?:\D*\d){3})?$)[\d -]+$/, {
    message: 'isbn must be a valid ISBN-10 or ISBN-13',
  })
  isbn: string;

  @IsString()
  @MinLength(1)
  @MaxLength(500)
  title: string;

  @IsArray()
  @IsString({ each: true })
  authors: string[];

  @IsOptional()
  @IsString()
  publisher?: string;

  @IsOptional()
  @IsInt()
  @Min(1000)
  year?: number;

  @IsString()
  language: string;

  @IsString()
  categoryId: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  tags?: string[];

  @IsOptional()
  @IsString()
  @IsUrl({}, { message: 'coverUrl must be a valid URL or relative path' })
  @Transform(({ value }: { value: unknown }) => value || undefined)
  coverUrl?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  totalCopies?: number;

  @IsOptional()
  @IsString()
  location?: string;
}
