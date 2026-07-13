import { Injectable, NotFoundException } from "@nestjs/common";
import { prisma } from "@iskra-hub/database";
import { NotificationsService } from "../notifications/notifications.service";
import { AchievementsService } from "../achievements/achievements.service";

@Injectable()
export class LikesService {
  constructor(
    private notifications: NotificationsService,
    private achievements: AchievementsService,
  ) {}

  async toggleLike(userId: string, postId: string) {
    const post = await prisma.post.findUnique({ where: { id: postId } });
    if (!post) throw new NotFoundException("Пост не найден");

    const existing = await prisma.like.findUnique({
      where: { userId_postId: { userId, postId } },
    });

    if (existing) {
      await prisma.like.delete({ where: { id: existing.id } });
      return { liked: false };
    }

    await prisma.like.create({ data: { userId, postId } });
    await this.achievements.checkLikeMilestones(post.authorId);

    await this.notifications.notify({
      recipientId: post.authorId,
      actorId: userId,
      type: "LIKE",
      entityId: postId,
    });

    return { liked: true };
  }

  async getLikers(postId: string, cursor?: string, take = 20) {
    const likes = await prisma.like.findMany({
      where: { postId },
      include: {
        user: { select: { id: true, username: true, displayName: true, avatarUrl: true } },
      },
      orderBy: { createdAt: "desc" },
      take: take + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    });

    const hasMore = likes.length > take;
    const items = hasMore ? likes.slice(0, take) : likes;

    return {
      items: items.map((l) => l.user),
      nextCursor: hasMore ? items[items.length - 1].id : null,
    };
  }
}
