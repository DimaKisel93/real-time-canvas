import { Injectable, OnModuleDestroy, Logger } from '@nestjs/common';
import { RedisService } from '../../redis/redis.service.js';

export type PresenceUser = {
  id: string;
  email: string;
  displayName: string;
  joinedAt: Date;
};

@Injectable()
export class PresenceService implements OnModuleDestroy {
  private readonly logger = new Logger(PresenceService.name);
  private readonly TTL_SECONDS = 120;

  constructor(private readonly redis: RedisService) {}

  async join(
    boardId: string,
    user: { id: string; email: string; displayName: string },
  ) {
    const client = this.redis.getClient();
    const key = `presence:board:${boardId}`;

    await client.hset(
      key,
      user.id,
      JSON.stringify({
        id: user.id,
        email: user.email,
        displayName: user.displayName,
        joinedAt: new Date(),
      }),
    );

    await client.expire(key, this.TTL_SECONDS);

    this.logger.log(`User ${user.email} joined presence for board ${boardId}`);
  }

  async leave(boardId: string, userId: string) {
    const client = this.redis.getClient();
    const key = `presence:board:${boardId}`;

    await client.hdel(key, userId);

    const remaining = await client.hlen(key);
    if (remaining === 0) {
      await client.del(key);
    }

    this.logger.log(`User ${userId} left presence for board ${boardId}`);
  }

  async getOnline(boardId: string): Promise<PresenceUser[]> {
    const client = this.redis.getClient();
    const key = `presence:board:${boardId}`;

    const data = await client.hgetall(key);
    if (Object.keys(data).length === 0) {
      return [];
    }

    const users: PresenceUser[] = [];
    for (const value of Object.values(data)) {
      try {
        const parsed = JSON.parse(value as string);
        if (!parsed || typeof parsed !== 'object') continue;
        users.push({
          id: parsed.id,
          email: parsed.email,
          displayName: parsed.displayName,
          joinedAt: parsed.joinedAt ? new Date(parsed.joinedAt) : new Date(),
        });
      } catch {
        // skip corrupted entries
      }
    }

    return users;
  }

  async getOnlineCount(boardId: string): Promise<number> {
    const client = this.redis.getClient();
    const key = `presence:board:${boardId}`;
    return await client.hlen(key);
  }

  async clearBoard(boardId: string) {
    const client = this.redis.getClient();
    await client.del(`presence:board:${boardId}`);
  }

  async onModuleDestroy() {
    // Nothing to do here - RedisService handles disconnect
  }
}
