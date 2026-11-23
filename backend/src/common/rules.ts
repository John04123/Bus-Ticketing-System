import { BadRequestException, ConflictException } from '@nestjs/common';

export function seatLabels(capacity: number) {
  return Array.from({ length: capacity }, (_, i) => `A${i + 1}`);
}

export function validateSeat(seat: string, capacity: number) {
  if (!seatLabels(capacity).includes(seat)) {
    throw new BadRequestException(`Seat must be A1 through A${capacity}.`);
  }
}

export function validateTimes(departure: Date, arrival: Date) {
  if (!Number.isFinite(+departure) || !Number.isFinite(+arrival) || arrival <= departure) {
    throw new BadRequestException('Arrival must be after departure.');
  }
}

export function requireFuture(departure: Date) {
  if (+departure <= Date.now()) {
    throw new ConflictException('This trip has already departed.');
  }
}
