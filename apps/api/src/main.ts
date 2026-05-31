/**
 * Bootstrap entrypoint for the Satija API.
 *
 * NestJS 10 + Fastify adapter + Swagger + global exception filter.
 * Globals registered here (filters, prefix, swagger) apply to every module
 * loaded by AppModule.
 */

import 'reflect-metadata';

import { Logger, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { FastifyAdapter, NestFastifyApplication } from '@nestjs/platform-fastify';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import fastifyCookie from '@fastify/cookie';
import fastifyCors from '@fastify/cors';
import fastifyHelmet from '@fastify/helmet';

import { AppModule } from './app.module';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { loadEnv } from './config/env';

async function bootstrap(): Promise<void> {
  const env = loadEnv(process.env);

  const app = await NestFactory.create<NestFastifyApplication>(
    AppModule,
    new FastifyAdapter({
      logger: env.NODE_ENV === 'production' ? false : { level: 'info' },
      trustProxy: true,
      bodyLimit: 5 * 1024 * 1024,
      genReqId: () => crypto.randomUUID(),
    }),
    { bufferLogs: true },
  );

  await app.register(fastifyHelmet, {
    contentSecurityPolicy: env.NODE_ENV === 'production',
    crossOriginEmbedderPolicy: false,
  });
  await app.register(fastifyCookie, {
    secret: env.COOKIE_SECRET,
    parseOptions: { sameSite: 'lax' },
  });
  await app.register(fastifyCors, {
    origin: env.CORS_ORIGINS?.split(',').map((s) => s.trim()) ?? true,
    credentials: true,
  });

  app.setGlobalPrefix('api/v1', { exclude: ['health', 'health/(.*)', 'docs', 'docs/(.*)'] });
  app.useGlobalFilters(new AllExceptionsFilter());
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: false, // Zod pipes do strict validation per-route
      transform: true,
    }),
  );

  // OpenAPI / Swagger
  const swaggerConfig = new DocumentBuilder()
    .setTitle('Satija API')
    .setDescription('REST + GraphQL + WebSocket gateway for the Satija restaurant platform.')
    .setVersion('1.0')
    .addBearerAuth({ type: 'http', scheme: 'bearer', bearerFormat: 'JWT' }, 'access-token')
    .addCookieAuth('satija_refresh', {
      type: 'apiKey',
      in: 'cookie',
      name: 'satija_refresh',
      description: 'HttpOnly refresh-token cookie',
    })
    .addTag('auth', 'Authentication and account management')
    .addTag('users', 'User and role administration')
    .addTag('branches', 'Multi-branch management')
    .addTag('catalog', 'Categories and products')
    .addTag('health', 'Service health and readiness')
    .build();
  const document = SwaggerModule.createDocument(app, swaggerConfig, {
    operationIdFactory: (controllerKey: string, methodKey: string) => `${controllerKey}_${methodKey}`,
  });
  SwaggerModule.setup('docs', app, document, {
    swaggerOptions: { persistAuthorization: true },
  });

  await app.listen(env.PORT, '0.0.0.0');
  const logger = new Logger('Bootstrap');
  logger.log(`API listening on http://0.0.0.0:${env.PORT}`);
  logger.log(`OpenAPI docs at http://localhost:${env.PORT}/docs`);
}

void bootstrap();
