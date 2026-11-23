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
import {
  ListQuery,
  BusDto,
  UpdateBusDto,
  RouteDto,
  UpdateRouteDto,
} from '../common/dtos';
import { CatalogService } from './catalog.service';

@Controller('buses')
export class BusesController {
  constructor(private service: CatalogService) {}

  @Public()
  @Get()
  list(@Query()
  q: ListQuery) {
    return this.service.list('buses', q);
  }

  @Public()
  @Get(':id')
  one(@Param('id', ParseIntPipe)
  id: number) {
    return this.service.one('buses', id);
  }

  @Admin()
  @Post()
  create(@Body()
  b: BusDto) {
    return this.service.createBus(b);
  }

  @Admin()
  @Patch(':id')
  update(
    @Param('id', ParseIntPipe)
    id: number,
    @Body()
    b: UpdateBusDto,
  ) {
    return this.service.updateBus(id, b);
  }

  @Admin()
  @Delete(':id')
  @HttpCode(204)
  remove(@Param('id', ParseIntPipe)
  id: number) {
    return this.service.remove('buses', id);
  }
}

@Controller('routes')
export class RoutesController {
  constructor(private service: CatalogService) {}

  @Public()
  @Get()
  list(@Query()
  q: ListQuery) {
    return this.service.list('routes', q);
  }

  @Public()
  @Get(':id')
  one(@Param('id', ParseIntPipe)
  id: number) {
    return this.service.one('routes', id);
  }

  @Admin()
  @Post()
  create(@Body()
  b: RouteDto) {
    return this.service.createRoute(b);
  }

  @Admin()
  @Patch(':id')
  update(
    @Param('id', ParseIntPipe)
    id: number,
    @Body()
    b: UpdateRouteDto,
  ) {
    return this.service.updateRoute(id, b);
  }

  @Admin()
  @Delete(':id')
  @HttpCode(204)
  remove(@Param('id', ParseIntPipe)
  id: number) {
    return this.service.remove('routes', id);
  }
}

@Module({ controllers: [BusesController, RoutesController], providers: [CatalogService] })
export class CatalogModule {}
