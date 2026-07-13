import { Test } from "@nestjs/testing";
import { prisma } from "@iskra-hub/database";
import { LikesService } from "./likes.service";
import { NotificationsService } from "../notifications/notifications.service";
import { AchievementsService } from "../achievements/achievements.service";

jest.mock("@iskra-hub/database", () => ({
  prisma: {
    post: { findUnique: jest.fn() },
    like: { findUnique: jest.fn(), create: jest.fn(), delete: jest.fn(), findMany: jest.fn() },
  },
}));

const mockedPrisma = prisma as unknown as {
  like: Record<string, jest.Mock>;
};

describe("LikesService", () => {
  let service: LikesService;

  beforeEach(async () => {
    jest.clearAllMocks();
    const moduleRef = await Test.createTestingModule({
      providers: [
        LikesService,
        { provide: NotificationsService, useValue: { notify: jest.fn() } },
        { provide: AchievementsService, useValue: { checkLikeMilestones: jest.fn() } },
      ],
    }).compile();
    service = moduleRef.get(LikesService);
  });

  describe("getLikers", () => {
    it("отдаёт пользователей без nextCursor, если результатов меньше лимита", async () => {
      mockedPrisma.like.findMany.mockResolvedValue([
        { id: "l1", user: { id: "u1" } },
        { id: "l2", user: { id: "u2" } },
      ]);

      const result = await service.getLikers("post-1", undefined, 20);

      expect(result.items).toEqual([{ id: "u1" }, { id: "u2" }]);
      expect(result.nextCursor).toBeNull();
    });

    it("отрезает +1 запись и возвращает nextCursor, если есть следующая страница", async () => {
      mockedPrisma.like.findMany.mockResolvedValue([
        { id: "l1", user: { id: "u1" } },
        { id: "l2", user: { id: "u2" } },
        { id: "l3", user: { id: "u3" } },
      ]);

      const result = await service.getLikers("post-1", undefined, 2);

      expect(result.items).toEqual([{ id: "u1" }, { id: "u2" }]);
      expect(result.nextCursor).toBe("l2");
    });
  });
});
