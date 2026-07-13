import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from "@nestjs/websockets";
import { Server, Socket } from "socket.io";
import { JwtService } from "@nestjs/jwt";
import { ConfigService } from "@nestjs/config";
import { Logger } from "@nestjs/common";
import { prisma } from "@iskra-hub/database";
import { PresenceService } from "./presence.service";

interface AuthenticatedSocket extends Socket {
  userId: string;
}

@WebSocketGateway({
  // CLIENT_URL может содержать несколько адресов через запятую (см. main.ts)
  cors: { origin: process.env.CLIENT_URL?.split(",").map((url) => url.trim()), credentials: true },
})
export class RealtimeGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  private logger = new Logger(RealtimeGateway.name);

  constructor(
    private jwtService: JwtService,
    private config: ConfigService,
    private presence: PresenceService,
  ) {}

  async handleConnection(client: AuthenticatedSocket) {
    try {
      const token = client.handshake.auth?.token as string;
      const payload = this.jwtService.verify(token, {
        secret: this.config.get<string>("JWT_ACCESS_SECRET"),
      });
      client.userId = payload.sub;

      // Личная "комната" пользователя — удобно слать события конкретному юзеру
      // независимо от того, сколько у него открыто вкладок/устройств
      client.join(`user:${client.userId}`);

      const justCameOnline = await this.presence.addConnection(client.userId);
      if (justCameOnline) {
        this.server.emit("user:online", { userId: client.userId });
      }
    } catch (err: any) {
      this.logger.warn(`Отклонено соединение без валидного токена: ${err.message}`);
      client.disconnect();
    }
  }

  async handleDisconnect(client: AuthenticatedSocket) {
    if (!client.userId) return;
    const wentOffline = await this.presence.removeConnection(client.userId);
    if (wentOffline) {
      this.server.emit("user:offline", { userId: client.userId });
    }
  }

  // Клиент присоединяется к комнате конкретного диалога, чтобы получать сообщения в реальном времени
  @SubscribeMessage("conversation:join")
  handleJoinConversation(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() data: { conversationId: string },
  ) {
    client.join(`conversation:${data.conversationId}`);
  }

  @SubscribeMessage("conversation:leave")
  handleLeaveConversation(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() data: { conversationId: string },
  ) {
    client.leave(`conversation:${data.conversationId}`);
  }

  // Индикатор "печатает..."
  @SubscribeMessage("typing:start")
  handleTypingStart(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() data: { conversationId: string },
  ) {
    client.to(`conversation:${data.conversationId}`).emit("typing:start", {
      userId: client.userId,
      conversationId: data.conversationId,
    });
  }

  @SubscribeMessage("typing:stop")
  handleTypingStop(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() data: { conversationId: string },
  ) {
    client.to(`conversation:${data.conversationId}`).emit("typing:stop", {
      userId: client.userId,
      conversationId: data.conversationId,
    });
  }

  @SubscribeMessage("conversation:markRead")
  async handleMarkRead(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() data: { conversationId: string },
  ) {
    await prisma.conversationParticipant.updateMany({
      where: { conversationId: data.conversationId, userId: client.userId },
      data: { lastReadAt: new Date() },
    });
    client.to(`conversation:${data.conversationId}`).emit("conversation:read", {
      userId: client.userId,
      conversationId: data.conversationId,
    });
  }

  // Вызывается из MessagesService после сохранения сообщения в БД
  emitNewMessage(conversationId: string, message: unknown) {
    this.server.to(`conversation:${conversationId}`).emit("message:new", message);
  }

  // Лёгкий пуш в личные комнаты получателей — доходит независимо от того,
  // открыт ли у них именно этот диалог (в отличие от emitNewMessage выше)
  notifyMessageArrived(recipientIds: string[], conversationId: string) {
    for (const userId of recipientIds) {
      this.server.to(`user:${userId}`).emit("message:incoming", { conversationId });
    }
  }
}
