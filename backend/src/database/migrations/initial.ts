import { MigrationInterface, QueryRunner } from 'typeorm';

export const schemaStatements = [
  `CREATE TABLE users (
    user_id INT AUTO_INCREMENT PRIMARY KEY,
    full_name VARCHAR(100) NOT NULL,
    email VARCHAR(100) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL,
    role ENUM('passenger','administrator') NOT NULL DEFAULT 'passenger'
  ) ENGINE=InnoDB`,
  `CREATE TABLE buses (
    bus_id INT AUTO_INCREMENT PRIMARY KEY,
    bus_number VARCHAR(20) NOT NULL UNIQUE,
    bus_type VARCHAR(100) NOT NULL,
    capacity INT NOT NULL,
    CONSTRAINT chk_capacity CHECK (capacity BETWEEN 1 AND 200)
  ) ENGINE=InnoDB`,
  `CREATE TABLE routes (
    route_id INT AUTO_INCREMENT PRIMARY KEY,
    origin VARCHAR(100) NOT NULL,
    destination VARCHAR(100) NOT NULL,
    distance_km DECIMAL(8,2) NOT NULL,
    CONSTRAINT chk_distance CHECK (distance_km > 0)
  ) ENGINE=InnoDB`,
  `CREATE TABLE trips (
    trip_id INT AUTO_INCREMENT PRIMARY KEY,
    bus_id INT NOT NULL,
    route_id INT NOT NULL,
    departure_datetime DATETIME NOT NULL,
    arrival_datetime DATETIME NOT NULL,
    fare DECIMAL(10,2) NOT NULL,
    CONSTRAINT fk_trip_bus FOREIGN KEY(bus_id) REFERENCES buses(bus_id) ON DELETE RESTRICT,
    CONSTRAINT fk_trip_route FOREIGN KEY(route_id) REFERENCES routes(route_id) ON DELETE RESTRICT,
    CONSTRAINT chk_times CHECK(arrival_datetime > departure_datetime),
    CONSTRAINT chk_fare CHECK(fare >= 0),
    INDEX ix_trip_time(bus_id,departure_datetime,arrival_datetime),
    INDEX ix_trip_route(route_id,departure_datetime)
  ) ENGINE=InnoDB`,
  `CREATE TABLE bookings (
    booking_id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    trip_id INT NOT NULL,
    booking_date DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    seat_number VARCHAR(10) NOT NULL,
    booking_status ENUM('confirmed','cancelled') NOT NULL DEFAULT 'confirmed',
    active_seat VARCHAR(10) GENERATED ALWAYS AS (CASE WHEN booking_status = 'confirmed' THEN seat_number ELSE NULL END) STORED,
    CONSTRAINT fk_booking_user FOREIGN KEY(user_id) REFERENCES users(user_id) ON DELETE RESTRICT,
    CONSTRAINT fk_booking_trip FOREIGN KEY(trip_id) REFERENCES trips(trip_id) ON DELETE RESTRICT,
    UNIQUE KEY uq_active_seat(trip_id,active_seat),
    INDEX ix_booking_user(user_id)
  ) ENGINE=InnoDB`,
];
export class Initial1730000000000 implements MigrationInterface {
  async up(q: QueryRunner) {
    for (const sql of schemaStatements) {
      await q.query(sql);
    }
  }
  async down(q: QueryRunner) {
    for (const table of ['bookings', 'trips', 'routes', 'buses', 'users']) {
      await q.query('DROP TABLE ' + table);
    }
  }
}
