import { Module, Global } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { DataSource } from 'typeorm';
import { dataSource } from './database/data-source';
import { AuthModule, AuthGuard } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { CatalogModule } from './catalog/catalog.module';
import { TripsModule } from './trips/trips.module';
import { BookingsModule } from './bookings/bookings.module';

@Global()
@Module({
  providers: [{ provide: DataSource, useFactory: () => dataSource.initialize() }],
  exports: [DataSource],
})
class DatabaseModule {}

@Module({
  imports: [
    DatabaseModule,
    AuthModule,
    UsersModule,
    CatalogModule,
    TripsModule,
    BookingsModule,
  ],
  providers: [{ provide: APP_GUARD, useClass: AuthGuard }],
})
export class AppModule {}
