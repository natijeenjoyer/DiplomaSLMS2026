import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
} from '@nestjs/common';
import { Role } from '@prisma/client';
import { CurrentUser, type AuthUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { ReservationsService } from './reservations.service';
import { CreateReservationDto } from './dto/create-reservation.dto';
import { ListReservationsQueryDto } from './dto/list-reservations-query.dto';

@Controller('reservations')
export class ReservationsController {
  constructor(private readonly reservations: ReservationsService) {}

  @Post()
  @Roles(Role.STUDENT)
  create(@Body() dto: CreateReservationDto, @CurrentUser() user: AuthUser) {
    return this.reservations.create(dto, user);
  }

  @Get('me')
  findMine(@CurrentUser() user: AuthUser, @Query() query: ListReservationsQueryDto) {
    return this.reservations.findMine(user.id, query);
  }

  @Get()
  @Roles(Role.LIBRARIAN, Role.ADMIN)
  findAll(@Query() query: ListReservationsQueryDto) {
    return this.reservations.findAll(query);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  cancel(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.reservations.cancel(id, user);
  }
}
