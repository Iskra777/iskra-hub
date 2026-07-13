import { Test } from "@nestjs/testing";
import { prisma } from "@iskra-hub/database";
import { CommentsService } from "./comments.service";
import { NotificationsService } from "../notifications/notifications.service";

jest.mock("@iskra-hub/database", () => ({
  prisma: {
    post: { findUnique: jest.fn() },
    comment: { findUnique: jest.fn(), create: jest.fn(), findMany: jest.fn(), delete: jest.fn() },
  },
}));

const mockedPrisma = prisma as unknown as {
  comment: Record<string, jest.Mock>;
};

describe("CommentsService", () => {
  let service: CommentsService;

  beforeEach(async () => {
    jest.clearAllMocks();
    const moduleRef = await Test.createTestingModule({
      providers: [CommentsService, { provide: NotificationsService, useValue: { notify: jest.fn() } }],
    }).compile();
    service = moduleRef.get(CommentsService);
  });

  describe("getForPost", () => {
    it("подтягивает ответы только для комментариев верхнего уровня, попавших в страницу", async () => {
      // Первый вызов findMany — топ-уровень (postId, parentId: null), второй — ответы на них
      mockedPrisma.comment.findMany
        .mockResolvedValueOnce([
          { id: "c1", parentId: null },
          { id: "c2", parentId: null },
        ])
        .mockResolvedValueOnce([{ id: "r1", parentId: "c1" }]);

      const result = await service.getForPost("post-1", undefined, 20);

      expect(mockedPrisma.comment.findMany).toHaveBeenNthCalledWith(
        2,
        expect.objectContaining({ where: { parentId: { in: ["c1", "c2"] } } }),
      );
      expect(result.items).toEqual([
        { id: "c1", parentId: null },
        { id: "c2", parentId: null },
        { id: "r1", parentId: "c1" },
      ]);
      expect(result.nextCursor).toBeNull();
    });

    it("не запрашивает ответы, если топ-уровневых комментариев нет", async () => {
      mockedPrisma.comment.findMany.mockResolvedValueOnce([]);

      const result = await service.getForPost("post-1");

      expect(mockedPrisma.comment.findMany).toHaveBeenCalledTimes(1);
      expect(result.items).toEqual([]);
      expect(result.nextCursor).toBeNull();
    });

    it("возвращает nextCursor по топ-уровневым комментариям при превышении лимита", async () => {
      mockedPrisma.comment.findMany
        .mockResolvedValueOnce([
          { id: "c1", parentId: null },
          { id: "c2", parentId: null },
          { id: "c3", parentId: null }, // +1 сверх лимита
        ])
        .mockResolvedValueOnce([]);

      const result = await service.getForPost("post-1", undefined, 2);

      expect(result.nextCursor).toBe("c2");
    });
  });
});
