import { Body, Controller, Get, HttpCode, HttpStatus, Param, Patch, Query } from '@nestjs/common';
import { Role } from '@prisma/client';
import { CurrentUser, type AuthUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { FinesService } from './fines.service';
import { ListFinesQueryDto } from './dto/list-fines-query.dto';
import { WaiveFineDto } from './dto/waive-fine.dto';

@Controller('fines')
export class FinesController {
  constructor(private readonly fines: FinesService) {}

  @Get('me')
  findMine(@CurrentUser() user: AuthUser, @Query() query: ListFinesQueryDto) {
    return this.fines.findMine(user.id, query);
  }

  @Get()
  @Roles(Role.LIBRARIAN, Role.ADMIN)
  findAll(@Query() query: ListFinesQueryDto) {
    return this.fines.findAll(query);
  }

  @Patch(':id/pay')
  @HttpCode(HttpStatus.OK)
  @Roles(Role.LIBRARIAN, Role.ADMIN)
  pay(@Param('id') id: string) {
    return this.fines.pay(id);
  }

  @Patch(':id/waive')
  @HttpCode(HttpStatus.OK)
  @Roles(Role.ADMIN)
  waive(@Param('id') id: string, @Body() dto: WaiveFineDto) {
    return this.fines.waive(id, dto.reason);
  }
}
