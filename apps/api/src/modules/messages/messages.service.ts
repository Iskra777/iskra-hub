import { ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { prisma } from "@iskra-hub/database";
import { RealtimeGateway } from "../realtime/realtime.gateway";

const PARTICIPANT_SELECT = {
  id: true,
  username: true,
  displayName: true,
  avatarUrl: true,
  isOnline: true,
} as const;

@Injectable()
export class MessagesService {
  constructor(private gateway: RealtimeGateway) {}

  // Находит существующий диалог между двумя пользователями или создаёт новый
  async getOrCreateConversation(userId: string, otherUsername: string) {
    const other = await prisma.user.findUnique({ where: { username: otherUsername } });
    if (!other) throw new NotFoundException("Пользователь не найден");
    if (other.id === userId) throw new ForbiddenException("Нельзя написать самому себе");

    const existing = await prisma.conversation.findFirst({
      where: {
        AND: [
          { participants: { some: { userId } } },
          { participants: { some: { userId: other.id } } },
        ],
      },
      include: { participants: { include: { user: { select: PARTICIPANT_SELECT } } } },
    });

    if (existing) return existing;

    return prisma.conversation.create({
      data: {
        participants: {
          create: [{ userId }, { userId: other.id }],
        },
      },
      include: { participants: { include: { user: { select: PARTICIPANT_SELECT } } } },
    });
  }

  async getMyConversations(userId: string) {
    const conversations = await prisma.conversation.findMany({
      where: { participants: { some: { userId } } },
      include: {
        participants: { include: { user: { select: PARTICIPANT_SELECT } } },
        messages: { orderBy: { createdAt: "desc" }, take: 1 },
      },
      orderBy: { updatedAt: "desc" },
    });

    if (conversations.length === 0) return [];

    // Один запрос на все диалоги вместо N (по одному на диалог) — порог lastReadAt
    // у каждого диалога свой, поэтому непрочитанные считаем на стороне приложения
    const convIds = conversations.map((c) => c.id);
    const unreadCandidates = await prisma.message.findMany({
      where: { conversationId: { in: convIds }, senderId: { not: userId } },
      select: { conversationId: true, createdAt: true },
    });

    return conversations.map((conv) => {
      const myParticipant = conv.participants.find((p) => p.userId === userId);
      const threshold = myParticipant?.lastReadAt ?? new Date(0);
      const unreadCount = unreadCandidates.filter(
        (m) => m.conversationId === conv.id && m.createdAt > threshold,
      ).length;
      return { ...conv, unreadCount };
    });
  }

  async getMessages(userId: string, conversationId: string, cursor?: string, take = 30) {
    await this.assertParticipant(userId, conversationId);

    const messages = await prisma.message.findMany({
      where: { conversationId },
      orderBy: { createdAt: "desc" },
      take: take + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      include: { sender: { select: PARTICIPANT_SELECT } },
    });

    const hasMore = messages.length > take;
    const items = hasMore ? messages.slice(0, take) : messages;

    return { items: items.reverse(), nextCursor: hasMore ? items[0].id : null };
  }

  async sendMessage(userId: string, conversationId: string, content: string) {
    await this.assertParticipant(userId, conversationId);

    const message = await prisma.message.create({
      data: { conversationId, senderId: userId, content },
      include: { sender: { select: PARTICIPANT_SELECT } },
    });

    // "Поднимаем" диалог наверх списка через updatedAt
    await prisma.conversation.update({
      where: { id: conversationId },
      data: { updatedAt: new Date() },
    });

    // Мгновенная доставка через сокет тем, кто подключён и в комнате диалога
    this.gateway.emitNewMessage(conversationId, message);

    // Лёгкий пуш остальным участникам — реагирует иконка "Повідомлення" в навигации,
    // даже если этот диалог у них сейчас не открыт
    const otherParticipants = await prisma.conversationParticipant.findMany({
      where: { conversationId, userId: { not: userId } },
      select: { userId: true },
    });
    this.gateway.notifyMessageArrived(
      otherParticipants.map((p) => p.userId),
      conversationId,
    );

    return message;
  }

  private async assertParticipant(userId: string, conversationId: string) {
    const participant = await prisma.conversationParticipant.findUnique({
      where: { conversationId_userId: { conversationId, userId } },
    });
    if (!participant) {
      throw new ForbiddenException("Вы не участник этого диалога");
    }
  }
}
