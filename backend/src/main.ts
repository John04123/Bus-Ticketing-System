import 'reflect-metadata';
import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import { AppModule } from './app.module';
import { ErrorFilter } from './common/error.filter';

async function bootstrap() {
  if (
    !process.env.JWT_SECRET ||
    process.env.JWT_SECRET.length < 32 ||
    process.env.JWT_SECRET.startsWith('replace-')
  ) {
    throw new Error('Set JWT_SECRET to a random secret of at least 32 characters.');
  }
  const app = await NestFactory.create(AppModule);
  app.enableCors({ origin: process.env.FRONTEND_ORIGIN || 'http://localhost:5173' });
  app.use(helmet());
  const handler = (_req: any, res: any) =>
    res
      .status(429)
      .json({
        success: false,
        statusCode: 429,
        message: 'Too many attempts. Try again in 15 minutes.',
        errors: [],
        timestamp: new Date().toISOString(),
      });
  app.use(
    '/api/v1/auth/login',
    rateLimit({
      windowMs: 15 * 60 * 1000,
      limit: 20,
      standardHeaders: 'draft-7',
      legacyHeaders: false,
      handler,
    }),
  );
  app.use(
    '/api/v1/users',
    rateLimit({
      windowMs: 15 * 60 * 1000,
      limit: 100,
      skip: (req) => req.method !== 'POST',
      handler,
    }),
  );
  app.setGlobalPrefix('api/v1');
  app.useGlobalPipes(
    new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }),
  );
  app.useGlobalFilters(new ErrorFilter());
  app.enableShutdownHooks();
  await app.listen(Number(process.env.PORT || 3000), '127.0.0.1');
}
bootstrap().catch((error) => {
  console.error(error);
  process.exit(1);
});
