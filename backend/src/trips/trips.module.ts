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
} from '@nestjs/common';
import { Admin, Public } from '../auth/auth.module';
import { TripDto, UpdateTripDto, ListQuery } from '../common/dtos';
import { TripsService } from './trips.service';

@Controller('trips')
export class TripsController {
  constructor(private service: TripsService) {}

  @Public()
  @Get()
  list(@Query()
  q: ListQuery) {
    return this.service.list(q);
  }

  @Public()
  @Get(':id/seats')
  seats(@Param('id', ParseIntPipe)
  id: number) {
    return this.service.seats(id);
  }

  @Public()
  @Get(':id')
  one(@Param('id', ParseIntPipe)
  id: number) {
    return this.service.one(id);
  }

  @Admin()
  @Post()
  create(@Body()
  b: TripDto) {
    return this.service.create(b);
  }

  @Admin()
  @Patch(':id')
  update(
    @Param('id', ParseIntPipe)
    id: number,
    @Body()
    b: UpdateTripDto,
  ) {
    return this.service.update(id, b);
  }

  @Admin()
  @Delete(':id')
  @HttpCode(204)
  remove(@Param('id', ParseIntPipe)
  id: number) {
    return this.service.remove(id);
  }
}

@Module({ controllers: [TripsController], providers: [TripsService] })
export class TripsModule {}
