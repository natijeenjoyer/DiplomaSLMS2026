import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { Role } from '@prisma/client';
import { CurrentUser, type AuthUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { LoansService } from './loans.service';
import { CreateLoanDto } from './dto/create-loan.dto';
import { ListLoansQueryDto } from './dto/list-loans-query.dto';
import { ListMyLoansQueryDto } from './dto/list-my-loans-query.dto';

@Controller('loans')
export class LoansController {
  constructor(private readonly loans: LoansService) {}

  @Post()
  @Roles(Role.LIBRARIAN, Role.ADMIN)
  create(@Body() dto: CreateLoanDto) {
    return this.loans.create(dto);
  }

  @Get('me')
  findMine(@CurrentUser() user: AuthUser, @Query() query: ListMyLoansQueryDto) {
    return this.loans.findMine(user.id, query);
  }

  @Get()
  @Roles(Role.LIBRARIAN, Role.ADMIN)
  findAll(@Query() query: ListLoansQueryDto) {
    return this.loans.findAll(query);
  }

  @Get(':id')
  findOne(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.loans.findOne(id, user);
  }

  @Patch(':id/return')
  @HttpCode(HttpStatus.OK)
  @Roles(Role.LIBRARIAN, Role.ADMIN)
  return(@Param('id') id: string) {
    return this.loans.return(id);
  }

  @Patch(':id/renew')
  @HttpCode(HttpStatus.OK)
  renew(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.loans.renew(id, user);
  }
}
