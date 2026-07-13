import { Injectable, NotFoundException } from "@nestjs/common";
import { prisma, ReactionType } from "@iskra-hub/database";
import { NotificationsService } from "../notifications/notifications.service";

@Injectable()
export class ReactionsService {
  constructor(private notifications: NotificationsService) {}

  async toggle(userId: string, postId: string, type: ReactionType) {
    const post = await prisma.post.findUnique({ where: { id: postId } });
    if (!post) throw new NotFoundException("Пост не найден");

    const existing = await prisma.reaction.findUnique({
      where: { userId_postId_type: { userId, postId, type } },
    });

    if (existing) {
      await prisma.reaction.delete({ where: { id: existing.id } });
    } else {
      await prisma.reaction.create({ data: { userId, postId, type } });
      await this.notifications.notify({
        recipientId: post.authorId,
        actorId: userId,
        type: "LIKE", // переиспользуем тип уведомления — реакция концептуально близка к лайку
        entityId: postId,
      });
    }

    return this.getSummary(postId, userId);
  }

  async getSummary(postId: string, viewerId?: string) {
    const reactions = await prisma.reaction.groupBy({
      by: ["type"],
      where: { postId },
      _count: true,
    });

    const myReactions = viewerId
      ? await prisma.reaction.findMany({ where: { postId, userId: viewerId }, select: { type: true } })
      : [];

    return {
      counts: reactions.reduce((acc, r) => ({ ...acc, [r.type]: r._count }), {} as Record<string, number>),
      myTypes: myReactions.map((r) => r.type),
    };
  }
}
