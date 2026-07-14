import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { prisma } from "@iskra-hub/database";
import { NotificationsService } from "../notifications/notifications.service";
import { AchievementsService } from "../achievements/achievements.service";

@Injectable()
export class FollowsService {
  constructor(
    private notifications: NotificationsService,
    private achievements: AchievementsService,
  ) {}

  async follow(followerId: string, followingUsername: string) {
    const target = await prisma.user.findUnique({ where: { username: followingUsername } });
    if (!target) throw new NotFoundException("Пользователь не найден");
    if (target.id === followerId) {
      throw new BadRequestException("Нельзя подписаться на самого себя");
    }

    try {
      await prisma.follow.create({
        data: { followerId, followingId: target.id },
      });
    } catch (e: any) {
      if (e.code === "P2002") {
        throw new ConflictException("Вы уже подписаны на этого пользователя");
      }
      throw e;
    }

    await this.notifications.notify({
      recipientId: target.id,
      actorId: followerId,
      type: "FOLLOW",
    });

    await this.achievements.checkFollowerMilestones(target.id);

    return { following: true };
  }

  async unfollow(followerId: string, followingUsername: string) {
    const target = await prisma.user.findUnique({ where: { username: followingUsername } });
    if (!target) throw new NotFoundException("Пользователь не найден");

    await prisma.follow.deleteMany({
      where: { followerId, followingId: target.id },
    });

    return { following: false };
  }

  async getFollowers(username: string, cursor?: string, take = 20) {
    const user = await prisma.user.findUnique({ where: { username } });
    if (!user) throw new NotFoundException("Пользователь не найден");

    const followers = await prisma.follow.findMany({
      where: { followingId: user.id },
      include: {
        follower: {
          select: { id: true, username: true, displayName: true, avatarUrl: true, isOnline: true },
        },
      },
      orderBy: { createdAt: "desc" },
      take: take + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    });

    const hasMore = followers.length > take;
    const items = hasMore ? followers.slice(0, take) : followers;

    return {
      items: items.map((f) => f.follower),
      nextCursor: hasMore ? items[items.length - 1].id : null,
    };
  }

  async getFollowing(username: string, cursor?: string, take = 20) {
    const user = await prisma.user.findUnique({ where: { username } });
    if (!user) throw new NotFoundException("Пользователь не найден");

    const following = await prisma.follow.findMany({
      where: { followerId: user.id },
      include: {
        following: {
          select: { id: true, username: true, displayName: true, avatarUrl: true, isOnline: true },
        },
      },
      orderBy: { createdAt: "desc" },
      take: take + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    });

    const hasMore = following.length > take;
    const items = hasMore ? following.slice(0, take) : following;

    return {
      items: items.map((f) => f.following),
      nextCursor: hasMore ? items[items.length - 1].id : null,
    };
  }

  // "Друзі" = взаємна підписка: я підписаний на нього І він на мене.
  // Окремої моделі немає — рахуємо напряму через Follow, без нових таблиць
  async getFriends(userId: string, cursor?: string, take = 20) {
    const myFollowing = await prisma.follow.findMany({
      where: { followerId: userId },
      select: { followingId: true },
    });
    const followingIds = myFollowing.map((f) => f.followingId);

    if (followingIds.length === 0) {
      return { items: [], nextCursor: null };
    }

    const mutual = await prisma.follow.findMany({
      where: { followerId: { in: followingIds }, followingId: userId },
      include: {
        follower: {
          select: { id: true, username: true, displayName: true, avatarUrl: true, isOnline: true },
        },
      },
      orderBy: { createdAt: "desc" },
      take: take + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    });

    const hasMore = mutual.length > take;
    const items = hasMore ? mutual.slice(0, take) : mutual;

    return {
      items: items.map((f) => f.follower),
      nextCursor: hasMore ? items[items.length - 1].id : null,
    };
  }

  // Лента "по подпискам" — посты только тех, на кого подписан viewer
  async getFollowingFeed(viewerId: string, params: { cursor?: string; take?: number }) {
    const { cursor, take = 20 } = params;

    const followingIds = await prisma.follow.findMany({
      where: { followerId: viewerId },
      select: { followingId: true },
    });
    const authorIds = followingIds.map((f) => f.followingId);

    if (authorIds.length === 0) {
      return { items: [], nextCursor: null };
    }

    const posts = await prisma.post.findMany({
      where: { authorId: { in: authorIds }, isDraft: false },
      orderBy: { createdAt: "desc" },
      take: take + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      include: {
        author: { select: { id: true, username: true, displayName: true, avatarUrl: true } },
        topic: true,
        _count: { select: { comments: true, likes: true, reactions: true } },
      },
    });

    const hasMore = posts.length > take;
    const items = hasMore ? posts.slice(0, take) : posts;

    return { items, nextCursor: hasMore ? items[items.length - 1].id : null };
  }
}
