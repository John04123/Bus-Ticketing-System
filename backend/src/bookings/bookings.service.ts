import {
  Injectable,
  ForbiddenException,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { Booking, Trip, Bus, User } from '../database/entities';
import { BookingDto, UpdateBookingDto, ListQuery } from '../common/dtos';
import { validateSeat, requireFuture } from '../common/rules';

@Injectable()
export class BookingsService {
  constructor(private db: DataSource) {}
  owner(booking: Booking, actor: User) {
    if (actor.role !== 'administrator' && booking.userId !== actor.userId) {
      throw new ForbiddenException('You can only access your own bookings.');
    }
  }
  async list(q: ListQuery, actor: User) {
    const qb = this.db
      .getRepository(Booking)
      .createQueryBuilder('b')
      .leftJoinAndSelect('b.trip', 't')
      .leftJoinAndSelect('t.route', 'route')
      .leftJoinAndSelect('t.bus', 'bus');
    if (actor.role !== 'administrator' || q.mine === 'true') {
      qb.andWhere('b.user_id = :userId', { userId: actor.userId });
    }
    if (q.tripId) {
      qb.andWhere('b.trip_id = :tripId', { tripId: q.tripId });
    }
    if (q.bookingStatus) {
      qb.andWhere('b.booking_status = :status', { status: q.bookingStatus });
    }
    const [data, total] = await qb
      .orderBy('b.bookingId', 'DESC')
      .skip((q.page - 1) * q.limit)
      .take(q.limit)
      .getManyAndCount();
    return { data, total, page: q.page, limit: q.limit };
  }
  async one(id: number, actor: User) {
    const b = await this.db
      .getRepository(Booking)
      .findOne({
        where: { bookingId: id },
        relations: { trip: { route: true, bus: true } },
      });
    if (!b) {
      throw new NotFoundException('Booking not found.');
    }
    this.owner(b, actor);
    return b;
  }
  async lockTrip(em: EntityManager, id: number) {
    const initial = await em.findOneBy(Trip, { tripId: id });
    if (!initial) {
      throw new NotFoundException('Trip not found.');
    }
    const bus = await em.findOne(Bus, {
      where: { busId: initial.busId },
      lock: { mode: 'pessimistic_write' },
    });
    const trip = await em.findOne(Trip, {
      where: { tripId: id },
      lock: { mode: 'pessimistic_write' },
    });
    if (!trip || !bus) {
      throw new NotFoundException('Trip not found.');
    }
    if (trip.busId !== initial.busId) {
      throw new ConflictException('Trip changed. Please retry.');
    }
    return { trip, bus };
  }
  async create(body: BookingDto, actor: User) {
    return this.db.transaction('READ COMMITTED', async (em) => {
      const { trip, bus } = await this.lockTrip(em, body.tripId);
      requireFuture(trip.departureDatetime);
      validateSeat(body.seatNumber, bus.capacity);
      if (
        await em.count(Booking, {
          where: {
            tripId: trip.tripId,
            seatNumber: body.seatNumber,
            bookingStatus: 'confirmed',
          },
        })
      ) {
        throw new ConflictException('This seat is already reserved.');
      }
      return em.save(
        Booking,
        em.create(Booking, {
          userId: actor.userId,
          tripId: body.tripId,
          seatNumber: body.seatNumber,
          bookingStatus: 'confirmed',
        }),
      );
    });
  }
  async update(id: number, body: UpdateBookingDto, actor: User) {
    const initial = await this.one(id, actor);
    if (body.bookingStatus && body.seatNumber) {
      throw new BadRequestException(
        'Cancel a booking or change its seat in separate requests.',
      );
    }
    return this.db.transaction('READ COMMITTED', async (em) => {
      const { trip, bus } = await this.lockTrip(em, initial.tripId);
      const b = await em.findOne(Booking, {
        where: { bookingId: id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!b) {
        throw new NotFoundException('Booking not found.');
      }
      this.owner(b, actor);
      if (b.bookingStatus === 'cancelled') {
        if (body.bookingStatus === 'cancelled') {
          return b;
        }
        throw new ConflictException(
          'Cancelled bookings cannot be changed or reactivated.',
        );
      }
      requireFuture(trip.departureDatetime);
      if (body.bookingStatus) {
        b.bookingStatus = 'cancelled';
      }
      if (body.seatNumber) {
        validateSeat(body.seatNumber, bus.capacity);
        b.seatNumber = body.seatNumber;
      }
      return em.save(b);
    });
  }
  async remove(id: number, actor: User) {
    const b = await this.one(id, actor);
    if (b.bookingStatus !== 'cancelled') {
      throw new ConflictException('Cancel the booking before permanently deleting it.');
    }
    await this.db.getRepository(Booking).delete(id);
  }
}
