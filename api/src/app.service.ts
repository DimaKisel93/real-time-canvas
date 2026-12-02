import { Injectable } from '@nestjs/common';
import { Redis } from 'ioredis';
import { PrismaService } from './prisma/prisma.service.js';
import { HEALTH_OK, HEALTH_UNHEALTHY, CHECK_OK, CHECK_ERROR } from './constants/health.constants.js';

@Injectable()
export class AppService {
  constructor(private readonly prisma: PrismaService) {}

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
    const redis = new Redis(process.env.REDIS_URL ?? 'redis://localhost:6379', {
      maxRetriesPerRequest: 1,
      connectTimeout: 2000,
      lazyConnect: false,
    });
    try {
      await redis.ping();
      return true;
    } finally {
      try {
        await redis.quit();
      } catch {
        // ignore quit errors on closed connection
      }
    }
  }
}
