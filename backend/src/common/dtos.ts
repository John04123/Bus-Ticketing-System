import {
  IsEmail,
  IsString,
  Length,
  IsInt,
  Min,
  Max,
  IsNumber,
  IsISO8601,
  Matches,
  IsIn,
  IsOptional,
  MaxLength,
} from 'class-validator';
import { PartialType } from '@nestjs/mapped-types';
import { Type } from 'class-transformer';

export class RegisterDto {
  @IsString()
  @Length(2, 100)
  fullName!: string;

  @IsEmail()
  @MaxLength(100)
  email!: string;

  @IsString()
  @Length(10, 72)
  password!: string;
}

export class UpdateUserDto extends PartialType(RegisterDto) {}

export class LoginDto {
  @IsEmail()
  @MaxLength(100)
  email!: string;

  @IsString()
  @Length(1, 72)
  password!: string;
}

export class BusDto {
  @IsString()
  @Length(1, 20)
  busNumber!: string;

  @IsString()
  @Length(1, 100)
  busType!: string;

  @IsInt()
  @Min(1)
  @Max(200)
  capacity!: number;
}

export class UpdateBusDto extends PartialType(BusDto) {}

export class RouteDto {
  @IsString()
  @Length(1, 100)
  origin!: string;

  @IsString()
  @Length(1, 100)
  destination!: string;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  @Max(999999.99)
  distanceKm!: number;
}

export class UpdateRouteDto extends PartialType(RouteDto) {}

export class TripDto {
  @IsInt()
  @Min(1)
  busId!: number;

  @IsInt()
  @Min(1)
  routeId!: number;

  @IsISO8601({ strict: true })
  @Matches(/(Z|[+-]\d{2}:\d{2})$/)
  departureDatetime!: string;

  @IsISO8601({ strict: true })
  @Matches(/(Z|[+-]\d{2}:\d{2})$/)
  arrivalDatetime!: string;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(99999999.99)
  fare!: number;
}

export class UpdateTripDto extends PartialType(TripDto) {}

export class BookingDto {
  @IsInt()
  @Min(1)
  tripId!: number;

  @IsString()
  @Matches(/^A[1-9]\d{0,2}$/)
  seatNumber!: string;
}

export class UpdateBookingDto {
  @IsOptional()
  @IsString()
  @Matches(/^A[1-9]\d{0,2}$/)
  seatNumber?: string;

  @IsOptional()
  @IsIn(['cancelled'])
  bookingStatus?: 'cancelled';
}

export class ListQuery {
  @IsOptional()
  @IsIn(['true'])
  mine?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit: number = 10;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  busType?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  origin?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  destination?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  routeId?: number;

  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  @IsISO8601({ strict: true })
  departureDate?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  tripId?: number;

  @IsOptional()
  @IsIn(['confirmed', 'cancelled'])
  bookingStatus?: string;
}
