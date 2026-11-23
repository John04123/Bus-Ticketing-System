import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { Bus, Route, Trip, Booking } from '../database/entities';
import {
  ListQuery,
  BusDto,
  UpdateBusDto,
  RouteDto,
  UpdateRouteDto,
} from '../common/dtos';

@Injectable()
export class CatalogService {
  constructor(private db: DataSource) {}
  async list(kind: 'buses' | 'routes', q: ListQuery) {
    const qb = this.db
      .getRepository(kind === 'buses' ? Bus : Route)
      .createQueryBuilder('r');
    if (kind === 'buses' && q.busType) {
      qb.andWhere('r.bus_type = :type', { type: q.busType });
    }
    if (kind === 'routes' && q.origin) {
      qb.andWhere('r.origin LIKE :origin', { origin: `%${q.origin}%` });
    }
    if (kind === 'routes' && q.destination) {
      qb.andWhere('r.destination LIKE :destination', {
        destination: `%${q.destination}%`,
      });
    }
    const [data, total] = await qb
      .orderBy(kind === 'buses' ? 'r.bus_id' : 'r.route_id', 'ASC')
      .skip((q.page - 1) * q.limit)
      .take(q.limit)
      .getManyAndCount();
    return { data, total, page: q.page, limit: q.limit };
  }
  async one(kind: 'buses' | 'routes', id: number) {
    const result =
      kind === 'buses'
        ? await this.db.getRepository(Bus).findOneBy({ busId: id })
        : await this.db.getRepository(Route).findOneBy({ routeId: id });
    if (!result) {
      throw new NotFoundException('Record not found.');
    }
    return result;
  }
  async createBus(body: BusDto) {
    return this.db.getRepository(Bus).save(this.db.getRepository(Bus).create(body));
  }
  async updateBus(id: number, body: UpdateBusDto) {
    return this.db.transaction(async (em) => {
      const bus = await em.findOne(Bus, {
        where: { busId: id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!bus) {
        throw new NotFoundException('Bus not found.');
      }
      if (body.capacity !== undefined && body.capacity !== bus.capacity) {
        const count = await em
          .getRepository(Booking)
          .createQueryBuilder('b')
          .innerJoin('b.trip', 't')
          .where('t.bus_id = :id', { id })
          .getCount();
        if (count) {
          throw new ConflictException(
            'Capacity cannot change while related booking records exist.',
          );
        }
      }
      return em.save(Bus, Object.assign(bus, body));
    });
  }
  async createRoute(body: RouteDto) {
    return this.db
      .getRepository(Route)
      .save({
        origin: body.origin,
        destination: body.destination,
        distanceKm: String(body.distanceKm),
      });
  }
  async updateRoute(id: number, body: UpdateRouteDto) {
    return this.db.transaction(async (em) => {
      const route = await em.findOne(Route, {
        where: { routeId: id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!route) {
        throw new NotFoundException('Route not found.');
      }
      if (await em.count(Trip, { where: { routeId: id } })) {
        throw new ConflictException('A route assigned to trips cannot be changed.');
      }
      return em.save(
        Route,
        Object.assign(route, {
          ...body,
          ...(body.distanceKm !== undefined
            ? { distanceKm: String(body.distanceKm) }
            : {}),
        }),
      );
    });
  }
  async remove(kind: 'buses' | 'routes', id: number) {
    await this.one(kind, id);
    if (kind === 'buses') {
      await this.db.getRepository(Bus).delete(id);
    }
    else {
      await this.db.getRepository(Route).delete(id);
    }
  }
}
