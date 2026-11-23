import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { Bus, Route, Trip, Booking } from '../database/entities';
import { TripDto, UpdateTripDto, ListQuery } from '../common/dtos';
import { validateTimes, seatLabels } from '../common/rules';

@Injectable()
export class TripsService {
  constructor(private db: DataSource) {}
  async list(q: ListQuery) {
    const qb = this.db
      .getRepository(Trip)
      .createQueryBuilder('t')
      .leftJoinAndSelect('t.bus', 'bus')
      .leftJoinAndSelect('t.route', 'route');
    if (q.routeId) {
      qb.andWhere('t.route_id = :routeId', { routeId: q.routeId });
    }
    if (q.departureDate) {
      qb.andWhere(
        't.departure_datetime >= :start AND t.departure_datetime < DATE_ADD(:start, INTERVAL 1 DAY)',
        { start: q.departureDate },
      );
    }
    const [data, total] = await qb
      .orderBy('t.departureDatetime', 'ASC')
      .skip((q.page - 1) * q.limit)
      .take(q.limit)
      .getManyAndCount();
    return { data, total, page: q.page, limit: q.limit };
  }
  async one(id: number) {
    const trip = await this.db
      .getRepository(Trip)
      .findOne({ where: { tripId: id }, relations: { bus: true, route: true } });
    if (!trip) {
      throw new NotFoundException('Trip not found.');
    }
    return trip;
  }
  async seats(id: number) {
    const trip = await this.one(id);
    const active = await this.db
      .getRepository(Booking)
      .find({ where: { tripId: id, bookingStatus: 'confirmed' } });
    const taken = new Set(active.map((b) => b.seatNumber));
    return {
      tripId: id,
      seats: seatLabels(trip.bus.capacity).map((seatNumber) => ({
        seatNumber,
        available: !taken.has(seatNumber),
      })),
      available: trip.bus.capacity - taken.size,
    };
  }
  async validate(em: EntityManager, trip: Trip) {
    validateTimes(trip.departureDatetime, trip.arrivalDatetime);
    const route = await em.findOne(Route, {
      where: { routeId: trip.routeId },
      lock: { mode: 'pessimistic_read' },
    });
    if (!route) {
      throw new NotFoundException('Route not found.');
    }
    const overlap = await em
      .getRepository(Trip)
      .createQueryBuilder('t')
      .where(
        't.bus_id = :busId AND t.departure_datetime < :arrival AND t.arrival_datetime > :departure AND t.trip_id <> :id',
        {
          busId: trip.busId,
          arrival: trip.arrivalDatetime,
          departure: trip.departureDatetime,
          id: trip.tripId || 0,
        },
      )
      .getCount();
    if (overlap) {
      throw new ConflictException('This bus already has an overlapping trip.');
    }
  }
  async create(body: TripDto) {
    return this.db.transaction(async (em) => {
      if (
        !(await em.findOne(Bus, {
          where: { busId: body.busId },
          lock: { mode: 'pessimistic_write' },
        }))
      ) {
        throw new NotFoundException('Bus not found.');
      }
      const trip = em.create(Trip, {
        ...body,
        departureDatetime: new Date(body.departureDatetime),
        arrivalDatetime: new Date(body.arrivalDatetime),
        fare: String(body.fare),
      });
      await this.validate(em, trip);
      return em.save(trip);
    });
  }
  async update(id: number, body: UpdateTripDto) {
    // All booking and trip changes lock bus before trip; changing buses locks both in ID order.
    const initial = await this.one(id);
    return this.db.transaction(async (em) => {
      for (const busId of [...new Set([initial.busId, body.busId ?? initial.busId])].sort(
        (a, b) => a - b,
      )) {
        if (
          !(await em.findOne(Bus, {
            where: { busId },
            lock: { mode: 'pessimistic_write' },
          }))
        ) {
          throw new NotFoundException('Bus not found.');
        }
      }
      const trip = await em.findOne(Trip, {
        where: { tripId: id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!trip) {
        throw new NotFoundException('Trip not found.');
      }
      if (trip.busId !== initial.busId) {
        throw new ConflictException('Trip changed. Please retry.');
      }
      if (await em.count(Booking, { where: { tripId: id } })) {
        throw new ConflictException('Trips with booking records cannot be modified.');
      }
      const updated = Object.assign(trip, body, {
        departureDatetime: new Date(body.departureDatetime ?? trip.departureDatetime),
        arrivalDatetime: new Date(body.arrivalDatetime ?? trip.arrivalDatetime),
        fare: String(body.fare ?? trip.fare),
      });
      await this.validate(em, updated);
      return em.save(updated);
    });
  }
  async remove(id: number) {
    await this.one(id);
    await this.db.getRepository(Trip).delete(id);
  }
}
