import { Test } from "@nestjs/testing";
import { prisma } from "@iskra-hub/database";
import { BookmarksService } from "./bookmarks.service";

jest.mock("@iskra-hub/database", () => ({
  prisma: {
    post: { findUnique: jest.fn() },
    bookmark: { findUnique: jest.fn(), create: jest.fn(), delete: jest.fn(), findMany: jest.fn() },
  },
}));

const mockedPrisma = prisma as unknown as {
  bookmark: Record<string, jest.Mock>;
};

describe("BookmarksService", () => {
  let service: BookmarksService;

  beforeEach(async () => {
    jest.clearAllMocks();
    const moduleRef = await Test.createTestingModule({ providers: [BookmarksService] }).compile();
    service = moduleRef.get(BookmarksService);
  });

  describe("getMyBookmarks", () => {
    it("возвращает nextCursor: null, если постов меньше лимита", async () => {
      mockedPrisma.bookmark.findMany.mockResolvedValue([
        { id: "b1", post: { id: "p1" } },
        { id: "b2", post: { id: "p2" } },
      ]);

      const result = await service.getMyBookmarks("user-1", undefined, 20);

      expect(result.items).toEqual([{ id: "p1" }, { id: "p2" }]);
      expect(result.nextCursor).toBeNull();
    });

    it("возвращает nextCursor последнего элемента, если есть ещё страница", async () => {
      mockedPrisma.bookmark.findMany.mockResolvedValue([
        { id: "b1", post: { id: "p1" } },
        { id: "b2", post: { id: "p2" } },
        { id: "b3", post: { id: "p3" } }, // +1 сверх лимита — признак наличия следующей страницы
      ]);

      const result = await service.getMyBookmarks("user-1", undefined, 2);

      expect(result.items).toEqual([{ id: "p1" }, { id: "p2" }]);
      expect(result.nextCursor).toBe("b2");
    });
  });
});
