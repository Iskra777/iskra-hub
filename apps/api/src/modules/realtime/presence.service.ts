import { Injectable } from "@nestjs/common";
import Redis from "ioredis";
import { ConfigService } from "@nestjs/config";
import { prisma } from "@iskra-hub/database";

@Injectable()
export class PresenceService {
  private redis: Redis;
  private readonly PRESENCE_PREFIX = "presence:";

  constructor(config: ConfigService) {
    this.redis = new Redis(config.get<string>("REDIS_URL")!);
  }

  /**
   * Инкрементим счётчик активных сокетов пользователя.
   * Возвращает true, если это ПЕРВОЕ соединение (пользователь только что стал онлайн).
   */
  async addConnection(userId: string): Promise<boolean> {
    const key = this.PRESENCE_PREFIX + userId;
    const count = await this.redis.incr(key);
    if (count === 1) {
      await prisma.user.update({ where: { id: userId }, data: { isOnline: true } });
      return true;
    }
    return false;
  }

  /**
   * Декрементим счётчик. Возвращает true, если пользователь стал офлайн
   * (было последнее соединение).
   */
  async removeConnection(userId: string): Promise<boolean> {
    const key = this.PRESENCE_PREFIX + userId;
    const count = await this.redis.decr(key);

    if (count <= 0) {
      await this.redis.del(key);
      await prisma.user.update({
        where: { id: userId },
        data: { isOnline: false, lastSeenAt: new Date() },
      });
      return true;
    }
    return false;
  }

  async isOnline(userId: string): Promise<boolean> {
    const count = await this.redis.get(this.PRESENCE_PREFIX + userId);
    return !!count && Number(count) > 0;
  }
}
