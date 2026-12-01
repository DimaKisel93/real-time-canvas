import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  app.use(
    (req: import('express').Request, res: import('express').Response, next: import('express').NextFunction) => {
      const incoming = (req.headers['x-request-id'] as string) || (req.headers['x-correlation-id'] as string);
      const id = incoming || require('crypto').randomUUID();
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
  await app.listen(port);
  console.log(`API listening on http://localhost:${port}/health`);
  console.log(`Swagger: http://localhost:${port}/api`);
}
await bootstrap();
