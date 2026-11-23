import {
  Module,
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  HttpCode,
  Param,
  ParseIntPipe,
  Query,
  Body,
  Req,
} from '@nestjs/common';
import { Admin } from '../auth/auth.module';
import { BookingDto, UpdateBookingDto, ListQuery } from '../common/dtos';
import { BookingsService } from './bookings.service';

@Controller('bookings')
export class BookingsController {
  constructor(private service: BookingsService) {}

  @Get()
  list(@Query()
  q: ListQuery, @Req()
  req: any) {
    return this.service.list(q, req.user);
  }

  @Get(':id')
  one(@Param('id', ParseIntPipe)
  id: number, @Req()
  req: any) {
    return this.service.one(id, req.user);
  }

  @Post()
  create(@Body()
  b: BookingDto, @Req()
  req: any) {
    return this.service.create(b, req.user);
  }

  @Patch(':id')
  update(
    @Param('id', ParseIntPipe)
    id: number,
    @Body()
    b: UpdateBookingDto,
    @Req()
    req: any,
  ) {
    return this.service.update(id, b, req.user);
  }

  @Admin()
  @Delete(':id')
  @HttpCode(204)
  remove(
    @Param('id', ParseIntPipe)
    id: number,
    @Req()
    req: any,
  ) {
    return this.service.remove(id, req.user);
  }
}

@Module({ controllers: [BookingsController], providers: [BookingsService] })
export class BookingsModule {}
