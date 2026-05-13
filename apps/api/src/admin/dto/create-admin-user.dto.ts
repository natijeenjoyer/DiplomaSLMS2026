import { IsEmail, IsIn, IsString, MinLength } from 'class-validator';
import { Role } from '@prisma/client';

export class CreateAdminUserDto {
  @IsEmail()
  email: string;

  @IsString()
  @MinLength(8)
  password: string;

  @IsString()
  @MinLength(1)
  fullName: string;

  @IsIn([Role.LIBRARIAN, Role.ADMIN])
  role: Role;
}
