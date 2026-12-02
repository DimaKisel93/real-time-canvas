import { Injectable } from '@nestjs/common';
import { RedisService } from './redis/redis.service.js';
import { PrismaService } from './prisma/prisma.service.js';
import {
  HEALTH_OK,
  HEALTH_UNHEALTHY,
  CHECK_OK,
  CHECK_ERROR,
} from './constants/health.constants.js';

@Injectable()
export class AppService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redisService: RedisService,
  ) {}

  async getHealth() {
    const [postgresResult, redisResult] = await Promise.allSettled([
      this.checkPostgres(),
      this.checkRedis(),
    ]);

    const postgresHealthy =
      postgresResult.status === 'fulfilled' && postgresResult.value;
    const redisHealthy =
      redisResult.status === 'fulfilled' && redisResult.value;
    const healthy = postgresHealthy && redisHealthy;

    return {
      status: healthy ? HEALTH_OK : HEALTH_UNHEALTHY,
      service: 'realtime-canvas-api',
      timestamp: new Date().toISOString(),
      checks: {
        postgres: postgresHealthy ? CHECK_OK : CHECK_ERROR,
        redis: redisHealthy ? CHECK_OK : CHECK_ERROR,
      },
    };
  }

  private async checkPostgres(): Promise<boolean> {
    await this.prisma.$queryRaw`SELECT 1`;
    return true;
  }

  private async checkRedis(): Promise<boolean> {
    return this.redisService.ping();
  }
}
