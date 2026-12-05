import { Module } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { validateEnv } from './config/env.validation.js';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { PresenceService } from './common/presence/presence.service.js';
import { AuthModule } from './auth/auth.module.js';
import { BoardsModule } from './boards/boards.module.js';
import { CanvasModule } from './canvas/canvas.module.js';
import { ElementsModule } from './elements/elements.module.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { RedisModule } from './redis/redis.module.js';
import { PresenceModule } from './common/presence/presence.module.js';
import { UsersModule } from './users/users.module.js';
import { LoggerModule } from './common/logger/logger.module.js';
import { QueueModule } from './queue/queue.module.js';
import { QueueService } from './queue/queue.service.js';
import { SnapshotsModule } from './snapshots/snapshots.module.js';
import { EventsModule } from './events/events.module.js';
import { ExceptionFilter } from './common/filters/exception.filter.js';
import { LoggerService } from './common/logger/logger.service.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env', '../.env'],
      validate: validateEnv,
    }),
    LoggerModule,
    PresenceModule,
    PrismaModule,
    RedisModule,
    QueueModule,
    AuthModule,
    UsersModule,
    BoardsModule,
    ElementsModule,
    CanvasModule,
    SnapshotsModule,
    EventsModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    PresenceService,
    QueueService,
    {
      provide: APP_FILTER,
      useFactory: (logger: LoggerService) => new ExceptionFilter(logger),
      inject: [LoggerService],
    },
  ],
})
export class AppModule {}
