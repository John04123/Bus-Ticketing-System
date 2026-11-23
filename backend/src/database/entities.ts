import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  OneToMany,
  JoinColumn,
} from 'typeorm';

@Entity('users')
export class User {
  @PrimaryGeneratedColumn({ name: 'user_id' })
  userId!: number;

  @Column({ name: 'full_name', type: 'varchar', length: 100 })
  fullName!: string;

  @Column({ type: 'varchar', length: 100, unique: true })
  email!: string;

  @Column({ type: 'varchar', length: 255, select: false })
  password!: string;

  @Column({ type: 'enum', enum: ['passenger', 'administrator'], default: 'passenger' })
  role!: 'passenger' | 'administrator';

  @OneToMany(() => Booking, (b) => b.user)
  bookings!: Booking[];
}

@Entity('buses')
export class Bus {
  @PrimaryGeneratedColumn({ name: 'bus_id' })
  busId!: number;

  @Column({ name: 'bus_number', type: 'varchar', length: 20, unique: true })
  busNumber!: string;

  @Column({ name: 'bus_type', type: 'varchar', length: 100 })
  busType!: string;

  @Column({ type: 'int' })
  capacity!: number;

  @OneToMany(() => Trip, (t) => t.bus)
  trips!: Trip[];
}

@Entity('routes')
export class Route {
  @PrimaryGeneratedColumn({ name: 'route_id' })
  routeId!: number;

  @Column({ type: 'varchar', length: 100 })
  origin!: string;

  @Column({ type: 'varchar', length: 100 })
  destination!: string;

  @Column({ name: 'distance_km', type: 'decimal', precision: 8, scale: 2 })
  distanceKm!: string;

  @OneToMany(() => Trip, (t) => t.route)
  trips!: Trip[];
}

@Entity('trips')
export class Trip {
  @PrimaryGeneratedColumn({ name: 'trip_id' })
  tripId!: number;

  @Column({ name: 'bus_id', type: 'int' })
  busId!: number;

  @Column({ name: 'route_id', type: 'int' })
  routeId!: number;

  @Column({ name: 'departure_datetime', type: 'datetime' })
  departureDatetime!: Date;

  @Column({ name: 'arrival_datetime', type: 'datetime' })
  arrivalDatetime!: Date;

  @Column({ type: 'decimal', precision: 10, scale: 2 })
  fare!: string;

  @ManyToOne(() => Bus, (b) => b.trips, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'bus_id' })
  bus!: Bus;

  @ManyToOne(() => Route, (r) => r.trips, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'route_id' })
  route!: Route;

  @OneToMany(() => Booking, (b) => b.trip)
  bookings!: Booking[];
}

@Entity('bookings')
export class Booking {
  @PrimaryGeneratedColumn({ name: 'booking_id' })
  bookingId!: number;

  @Column({ name: 'user_id', type: 'int' })
  userId!: number;

  @Column({ name: 'trip_id', type: 'int' })
  tripId!: number;

  @Column({ name: 'booking_date', type: 'datetime', default: () => 'CURRENT_TIMESTAMP' })
  bookingDate!: Date;

  @Column({ name: 'seat_number', type: 'varchar', length: 10 })
  seatNumber!: string;

  @Column({
    name: 'booking_status',
    type: 'enum',
    enum: ['confirmed', 'cancelled'],
    default: 'confirmed',
  })
  bookingStatus!: 'confirmed' | 'cancelled';

  @ManyToOne(() => User, (u) => u.bookings, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'user_id' })
  user!: User;

  @ManyToOne(() => Trip, (t) => t.bookings, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'trip_id' })
  trip!: Trip;
}

export const entities = [User, Bus, Route, Trip, Booking];
