import { Test } from "@nestjs/testing";
import { ForbiddenException, NotFoundException } from "@nestjs/common";
import { prisma } from "@iskra-hub/database";
import { MessagesService } from "./messages.service";
import { RealtimeGateway } from "../realtime/realtime.gateway";

jest.mock("@iskra-hub/database", () => ({
  prisma: {
    user: { findUnique: jest.fn() },
    conversation: { findFirst: jest.fn(), findMany: jest.fn(), create: jest.fn(), update: jest.fn() },
    conversationParticipant: { findUnique: jest.fn(), findMany: jest.fn() },
    message: { create: jest.fn(), findMany: jest.fn(), count: jest.fn() },
  },
}));

const mockedPrisma = prisma as unknown as {
  user: Record<string, jest.Mock>;
  conversation: Record<string, jest.Mock>;
  conversationParticipant: Record<string, jest.Mock>;
  message: Record<string, jest.Mock>;
};

describe("MessagesService", () => {
  let service: MessagesService;
  let gateway: { emitNewMessage: jest.Mock; notifyMessageArrived: jest.Mock };

  beforeEach(async () => {
    jest.clearAllMocks();

    gateway = { emitNewMessage: jest.fn(), notifyMessageArrived: jest.fn() };

    const moduleRef = await Test.createTestingModule({
      providers: [MessagesService, { provide: RealtimeGateway, useValue: gateway }],
    }).compile();

    service = moduleRef.get(MessagesService);
  });

  describe("getOrCreateConversation", () => {
    it("бросает NotFoundException, если собеседник не существует", async () => {
      mockedPrisma.user.findUnique.mockResolvedValue(null);

      await expect(service.getOrCreateConversation("user-1", "ghost")).rejects.toThrow(
        NotFoundException,
      );
    });

    it("бросает ForbiddenException при попытке написать самому себе", async () => {
      mockedPrisma.user.findUnique.mockResolvedValue({ id: "user-1", username: "me" });

      await expect(service.getOrCreateConversation("user-1", "me")).rejects.toThrow(
        ForbiddenException,
      );
    });

    it("возвращает существующий диалог, если он уже есть", async () => {
      mockedPrisma.user.findUnique.mockResolvedValue({ id: "user-2", username: "other" });
      mockedPrisma.conversation.findFirst.mockResolvedValue({ id: "conv-1" });

      const result = await service.getOrCreateConversation("user-1", "other");

      expect(result).toEqual({ id: "conv-1" });
      expect(mockedPrisma.conversation.create).not.toHaveBeenCalled();
    });

    it("создаёт новый диалог, если его ещё нет", async () => {
      mockedPrisma.user.findUnique.mockResolvedValue({ id: "user-2", username: "other" });
      mockedPrisma.conversation.findFirst.mockResolvedValue(null);
      mockedPrisma.conversation.create.mockResolvedValue({ id: "conv-new" });

      const result = await service.getOrCreateConversation("user-1", "other");

      expect(mockedPrisma.conversation.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: { participants: { create: [{ userId: "user-1" }, { userId: "user-2" }] } },
        }),
      );
      expect(result).toEqual({ id: "conv-new" });
    });
  });

  describe("sendMessage", () => {
    it("бросает ForbiddenException, если пользователь не участник диалога", async () => {
      mockedPrisma.conversationParticipant.findUnique.mockResolvedValue(null);

      await expect(service.sendMessage("user-1", "conv-1", "привіт")).rejects.toThrow(
        ForbiddenException,
      );
      expect(mockedPrisma.message.create).not.toHaveBeenCalled();
    });

    it("создаёт сообщение, поднимает диалог и рассылает через сокет", async () => {
      mockedPrisma.conversationParticipant.findUnique.mockResolvedValue({ id: "part-1" });
      mockedPrisma.message.create.mockResolvedValue({ id: "msg-1", content: "привіт" });
      mockedPrisma.conversation.update.mockResolvedValue({});
      mockedPrisma.conversationParticipant.findMany.mockResolvedValue([{ userId: "user-2" }]);

      const result = await service.sendMessage("user-1", "conv-1", "привіт");

      expect(mockedPrisma.message.create).toHaveBeenCalledWith(
        expect.objectContaining({ data: { conversationId: "conv-1", senderId: "user-1", content: "привіт" } }),
      );
      expect(mockedPrisma.conversation.update).toHaveBeenCalledWith({
        where: { id: "conv-1" },
        data: { updatedAt: expect.any(Date) },
      });
      expect(gateway.emitNewMessage).toHaveBeenCalledWith("conv-1", { id: "msg-1", content: "привіт" });
      expect(mockedPrisma.conversationParticipant.findMany).toHaveBeenCalledWith({
        where: { conversationId: "conv-1", userId: { not: "user-1" } },
        select: { userId: true },
      });
      expect(gateway.notifyMessageArrived).toHaveBeenCalledWith(["user-2"], "conv-1");
      expect(result).toEqual({ id: "msg-1", content: "привіт" });
    });
  });

  describe("getMessages", () => {
    it("бросает ForbiddenException, если пользователь не участник диалога", async () => {
      mockedPrisma.conversationParticipant.findUnique.mockResolvedValue(null);

      await expect(service.getMessages("user-1", "conv-1")).rejects.toThrow(ForbiddenException);
    });

    it("возвращает сообщения в хронологическом порядке без лишней страницы", async () => {
      mockedPrisma.conversationParticipant.findUnique.mockResolvedValue({ id: "part-1" });
      mockedPrisma.message.findMany.mockResolvedValue([
        { id: "3", createdAt: new Date(3) },
        { id: "2", createdAt: new Date(2) },
        { id: "1", createdAt: new Date(1) },
      ]);

      const result = await service.getMessages("user-1", "conv-1", undefined, 30);

      expect(result.items.map((m) => m.id)).toEqual(["1", "2", "3"]);
      expect(result.nextCursor).toBeNull();
    });
  });

  describe("getMyConversations", () => {
    it("считает unreadCount одним запросом на все диалоги (без N+1)", async () => {
      mockedPrisma.conversation.findMany.mockResolvedValue([
        {
          id: "conv-1",
          participants: [{ userId: "user-1", lastReadAt: new Date(10) }, { userId: "user-2" }],
        },
        {
          id: "conv-2",
          participants: [{ userId: "user-1", lastReadAt: null }, { userId: "user-3" }],
        },
      ]);
      mockedPrisma.message.findMany.mockResolvedValue([
        { conversationId: "conv-1", createdAt: new Date(5) }, // старше lastReadAt — прочитано
        { conversationId: "conv-1", createdAt: new Date(20) }, // новее lastReadAt — непрочитано
        { conversationId: "conv-2", createdAt: new Date(1) }, // lastReadAt нет — непрочитано
      ]);

      const result = await service.getMyConversations("user-1");

      // Ровно один запрос за диалогами и один за сообщениями — не по одному на диалог
      expect(mockedPrisma.message.findMany).toHaveBeenCalledTimes(1);
      expect(mockedPrisma.message.findMany).toHaveBeenCalledWith({
        where: { conversationId: { in: ["conv-1", "conv-2"] }, senderId: { not: "user-1" } },
        select: { conversationId: true, createdAt: true },
      });
      expect(result.find((c: any) => c.id === "conv-1")?.unreadCount).toBe(1);
      expect(result.find((c: any) => c.id === "conv-2")?.unreadCount).toBe(1);
    });

    it("возвращает пустой массив без лишнего запроса, если диалогов нет", async () => {
      mockedPrisma.conversation.findMany.mockResolvedValue([]);

      const result = await service.getMyConversations("user-1");

      expect(result).toEqual([]);
      expect(mockedPrisma.message.findMany).not.toHaveBeenCalled();
    });
  });
});
