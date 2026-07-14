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

  describe("getFriends", () => {
    it("возвращает пустой список без лишнего запроса, если ни на кого не подписан", async () => {
      mockedPrisma.follow.findMany.mockResolvedValueOnce([]);

      const result = await service.getFriends("user-1");

      expect(result).toEqual({ items: [], nextCursor: null });
      expect(mockedPrisma.follow.findMany).toHaveBeenCalledTimes(1);
    });

    it("повертає лише взаємні підписки (тих, хто теж підписаний у відповідь)", async () => {
      mockedPrisma.follow.findMany
        .mockResolvedValueOnce([{ followingId: "b" }, { followingId: "c" }]) // я підписаний на b, c
        .mockResolvedValueOnce([{ id: "f1", follower: { id: "b", username: "b" } }]); // з них тільки b підписаний у відповідь

      const result = await service.getFriends("user-1");

      expect(mockedPrisma.follow.findMany).toHaveBeenNthCalledWith(2, {
        where: { followerId: { in: ["b", "c"] }, followingId: "user-1" },
        include: expect.any(Object),
        orderBy: { createdAt: "desc" },
        take: 21,
      });
      expect(result.items).toEqual([{ id: "b", username: "b" }]);
      expect(result.nextCursor).toBeNull();
    });
  });
});
