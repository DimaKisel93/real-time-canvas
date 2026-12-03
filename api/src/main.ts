import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { randomUUID } from 'crypto';
import { AppModule } from './app.module.js';
import { RedisIoAdapter } from './common/adapters/redis-io.adapter.js';
import { RedisService } from './redis/redis.service.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  const redisService = app.get(RedisService);
  app.useWebSocketAdapter(new RedisIoAdapter(app, redisService));

  app.use(
    (
      req: import('express').Request,
      res: import('express').Response,
      next: import('express').NextFunction,
    ) => {
      const incoming =
        (req.headers['x-request-id'] as string) ||
        (req.headers['x-correlation-id'] as string);
      const id = incoming || randomUUID();
      req.headers['x-request-id'] = id;
      res.setHeader('X-Request-Id', id);
      next();
    },
  );

  app.enableCors({
    origin: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    headers: { 'Content-Type': 'application/json' },
    credentials: true,
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  );

  const config = new DocumentBuilder()
    .setTitle('Realtime Canvas API')
    .setDescription('Collaborative canvas with event sourcing')
    .setVersion('1.0')
    .addTag('boards')
    .addTag('users')
    .addBearerAuth()
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api', app, document);

  const port = process.env.PORT ?? 3000;
  const numericPort = typeof port === 'number' ? port : parseInt(port, 10);

  await app.listen(numericPort);
  console.log(`API listening on http://localhost:${numericPort}/health`);
  console.log(`Swagger: http://localhost:${numericPort}/api`);

  app.enableShutdownHooks();
}
await bootstrap();
