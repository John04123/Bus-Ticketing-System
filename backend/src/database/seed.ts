import { hash } from 'bcryptjs';
import { dataSource } from './data-source';
import { User, Bus, Route, Trip } from './entities';

async function seed() {
  if (!process.env.DEMO_PASSWORD || process.env.DEMO_PASSWORD.length < 10) {
    throw new Error('Set DEMO_PASSWORD (at least 10 characters).');
  }
  await dataSource.initialize();
  const password = await hash(process.env.DEMO_PASSWORD, 12);
  await dataSource.transaction(async (em) => {
    for (const [fullName, email, role] of [
      ['Demo Administrator', 'admin@example.test', 'administrator'],
      ['Alex Rivera', 'alex@example.test', 'passenger'],
      ['Sam Cruz', 'sam@example.test', 'passenger'],
    ] as const) {
      if (!(await em.findOneBy(User, { email }))) {
        await em.save(User, em.create(User, { fullName, email, password, role }));
      }
    }
    if (await em.count(Bus)) {
      return;
    }
    const bus = await em.save(
      Bus,
      em.create(Bus, { busNumber: 'DEMO-101', busType: 'Air-conditioned', capacity: 24 }),
    );
    const route = await em.save(
      Route,
      em.create(Route, { origin: 'Manila', destination: 'Baguio', distanceKm: '250.00' }),
    );
    const departure = new Date();
    departure.setUTCDate(departure.getUTCDate() + 7);
    departure.setUTCHours(0, 0, 0, 0);
    await em.save(
      Trip,
      em.create(Trip, {
        busId: bus.busId,
        routeId: route.routeId,
        departureDatetime: departure,
        arrivalDatetime: new Date(+departure + 6 * 3600000),
        fare: '750.00',
      }),
    );
  });
  await dataSource.destroy();
  console.log('Fictional demo records ready. Password comes from DEMO_PASSWORD.');
}
seed().catch((error) => {
  console.error(error);
  process.exit(1);
});
