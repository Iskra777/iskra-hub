import { Test } from "@nestjs/testing";
import { NotFoundException } from "@nestjs/common";
import { prisma } from "@iskra-hub/database";
import { FollowsService } from "./follows.service";
import { NotificationsService } from "../notifications/notifications.service";
import { AchievementsService } from "../achievements/achievements.service";

jest.mock("@iskra-hub/database", () => ({
  prisma: {
    user: { findUnique: jest.fn() },
    follow: { create: jest.fn(), deleteMany: jest.fn(), findMany: jest.fn() },
    post: { findMany: jest.fn() },
  },
}));

const mockedPrisma = prisma as unknown as {
  user: Record<string, jest.Mock>;
  follow: Record<string, jest.Mock>;
};

describe("FollowsService", () => {
  let service: FollowsService;

  beforeEach(async () => {
    jest.clearAllMocks();
    const moduleRef = await Test.createTestingModule({
      providers: [
        FollowsService,
        { provide: NotificationsService, useValue: { notify: jest.fn() } },
        { provide: AchievementsService, useValue: { checkFollowerMilestones: jest.fn() } },
      ],
    }).compile();
    service = moduleRef.get(FollowsService);
  });

  describe("getFollowers", () => {
    it("бросает NotFoundException для несуществующего пользователя", async () => {
      mockedPrisma.user.findUnique.mockResolvedValue(null);

      await expect(service.getFollowers("ghost")).rejects.toThrow(NotFoundException);
    });

    it("пагинирует и возвращает nextCursor при наличии следующей страницы", async () => {
      mockedPrisma.user.findUnique.mockResolvedValue({ id: "user-1", username: "target" });
      mockedPrisma.follow.findMany.mockResolvedValue([
        { id: "f1", follower: { id: "a" } },
        { id: "f2", follower: { id: "b" } },
        { id: "f3", follower: { id: "c" } },
      ]);

      const result = await service.getFollowers("target", undefined, 2);

      expect(result.items).toEqual([{ id: "a" }, { id: "b" }]);
      expect(result.nextCursor).toBe("f2");
    });
  });

  describe("getFollowing", () => {
    it("возвращает nextCursor: null, если результатов меньше лимита", async () => {
      mockedPrisma.user.findUnique.mockResolvedValue({ id: "user-1", username: "target" });
      mockedPrisma.follow.findMany.mockResolvedValue([{ id: "f1", following: { id: "a" } }]);

      const result = await service.getFollowing("target", undefined, 20);

      expect(result.items).toEqual([{ id: "a" }]);
      expect(result.nextCursor).toBeNull();
    });
  });
});
