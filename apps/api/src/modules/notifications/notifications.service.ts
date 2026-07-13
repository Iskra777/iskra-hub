import { Injectable } from "@nestjs/common";
import { prisma, NotificationType } from "@iskra-hub/database";
import { RealtimeGateway } from "../realtime/realtime.gateway";

const ACTOR_SELECT = {
  id: true,
  username: true,
  displayName: true,
  avatarUrl: true,
} as const;

@Injectable()
export class NotificationsService {
  constructor(private gateway: RealtimeGateway) {}

  /**
   * Единая точка создания уведомлений. Вызывается из других сервисов
   * (лайки, комментарии, подписки, достижения) как побочный эффект их основного действия.
   */
  async notify(params: {
    recipientId: string;
    actorId?: string;
    type: NotificationType;
    entityId?: string;
  }) {
    // Не уведомляем самого себя о действиях над своим контентом (лайк своего поста и т.д.)
    // Но системные уведомления (achievement) без actorId всегда проходят.
    if (params.actorId && params.recipientId === params.actorId) return null;

    const notification = await prisma.notification.create({
      data: {
        recipientId: params.recipientId,
        actorId: params.actorId,
        type: params.type,
        entityId: params.entityId,
      },
      include: { actor: { select: ACTOR_SELECT } },
    });

    // Пушим в реальном времени, если получатель онлайн — если нет,
    // он всё равно увидит уведомление при следующем заходе через HTTP-эндпоинт
    this.gateway.server.to(`user:${params.recipientId}`).emit("notification:new", notification);

    return notification;
  }

  async getMyNotifications(userId: string, cursor?: string, take = 20) {
    const notifications = await prisma.notification.findMany({
      where: { recipientId: userId },
      orderBy: { createdAt: "desc" },
      take: take + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      include: { actor: { select: ACTOR_SELECT } },
    });

    const hasMore = notifications.length > take;
    const items = hasMore ? notifications.slice(0, take) : notifications;

    return { items, nextCursor: hasMore ? items[items.length - 1].id : null };
  }

  async getUnreadCount(userId: string) {
    const count = await prisma.notification.count({
      where: { recipientId: userId, isRead: false },
    });
    return { count };
  }

  async markAsRead(userId: string, notificationId: string) {
    await prisma.notification.updateMany({
      where: { id: notificationId, recipientId: userId },
      data: { isRead: true },
    });
    return { success: true };
  }

  async markAllAsRead(userId: string) {
    await prisma.notification.updateMany({
      where: { recipientId: userId, isRead: false },
      data: { isRead: true },
    });
    return { success: true };
  }
}
