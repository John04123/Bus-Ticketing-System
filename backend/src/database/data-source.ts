import 'reflect-metadata';
import 'dotenv/config';
import { DataSource } from 'typeorm';
import { entities } from './entities';
import { Initial1730000000000 } from './migrations/initial';

export const dataSource = new DataSource({
  type: 'mysql',
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT || 3306),
  username: process.env.DB_USERNAME,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_DATABASE || 'bus_ticketing',
  timezone: 'Z',
  entities,
  migrations: [Initial1730000000000],
  synchronize: false,
  logging: false,
});
