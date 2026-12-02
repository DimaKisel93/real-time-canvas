import { Test, TestingModule } from '@nestjs/testing';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { PrismaService } from './prisma/prisma.service.js';
import { RedisService } from './redis/redis.service.js';

describe('AppController', () => {
  let appController: AppController;

  beforeEach(async () => {
    const app: TestingModule = await Test.createTestingModule({
      controllers: [AppController],
      providers: [
        AppService,
        {
          provide: PrismaService,
          useValue: { $queryRaw: async () => [] },
        },
        {
          provide: RedisService,
          useValue: { ping: async () => false },
        },
      ],
    }).compile();

    appController = app.get<AppController>(AppController);
  });

  describe('health', () => {
    it('should return service status', async () => {
      const result = await appController.getHealth();
      expect(result.status).toBe('unhealthy');
      expect(result.checks.postgres).toBe('ok');
      expect(result.checks.redis).toBe('error');
    });
  });
});
