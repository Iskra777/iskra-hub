import { Test } from "@nestjs/testing";
import { prisma } from "@iskra-hub/database";
import { AchievementsService } from "./achievements.service";
import { NotificationsService } from "../notifications/notifications.service";

jest.mock("@iskra-hub/database", () => ({
  prisma: {
    post: { count: jest.fn() },
    like: { count: jest.fn() },
    follow: { count: jest.fn() },
    achievement: { findUnique: jest.fn() },
    userAchievement: { findUnique: jest.fn(), create: jest.fn() },
    user: { update: jest.fn() },
  },
}));

const mockedPrisma = prisma as unknown as {
  post: Record<string, jest.Mock>;
  achievement: Record<string, jest.Mock>;
  userAchievement: Record<string, jest.Mock>;
  user: Record<string, jest.Mock>;
};

describe("AchievementsService", () => {
  let service: AchievementsService;
  let notifications: { notify: jest.Mock };

  beforeEach(async () => {
    jest.clearAllMocks();
    notifications = { notify: jest.fn() };

    const moduleRef = await Test.createTestingModule({
      providers: [AchievementsService, { provide: NotificationsService, useValue: notifications }],
    }).compile();

    service = moduleRef.get(AchievementsService);
  });

  describe("checkPostMilestones → unlock → level-up", () => {
    it("начисляет XP, но не повышает уровень, если порог не пройден", async () => {
      mockedPrisma.post.count.mockResolvedValue(1);
      mockedPrisma.achievement.findUnique.mockResolvedValue({ id: "ach-1", slug: "first-post" });
      mockedPrisma.userAchievement.findUnique.mockResolvedValue(null);
      mockedPrisma.userAchievement.create.mockResolvedValue({});
      // Было 0 xp, +50 = 50 — level = floor(50/100)+1 = 1, как и раньше
      mockedPrisma.user.update.mockResolvedValueOnce({ xp: 50, level: 1 });

      await service.checkPostMilestones("user-1");

      expect(mockedPrisma.user.update).toHaveBeenCalledTimes(1);
      expect(notifications.notify).toHaveBeenCalledWith(
        expect.objectContaining({ recipientId: "user-1", type: "ACHIEVEMENT" }),
      );
    });

    it("повышает уровень и шлёт SYSTEM-уведомление при пересечении порога XP", async () => {
      mockedPrisma.post.count.mockResolvedValue(10);
      mockedPrisma.achievement.findUnique.mockResolvedValue({ id: "ach-2", slug: "ten-posts" });
      mockedPrisma.userAchievement.findUnique.mockResolvedValue(null);
      mockedPrisma.userAchievement.create.mockResolvedValue({});
      // Было 60 xp (level 1), +50 = 110 — floor(110/100)+1 = 2 → level-up
      mockedPrisma.user.update.mockResolvedValueOnce({ xp: 110, level: 1 }).mockResolvedValueOnce({});

      await service.checkPostMilestones("user-1");

      expect(mockedPrisma.user.update).toHaveBeenCalledTimes(2);
      expect(mockedPrisma.user.update).toHaveBeenNthCalledWith(2, {
        where: { id: "user-1" },
        data: { level: 2 },
      });
      expect(notifications.notify).toHaveBeenCalledWith({ recipientId: "user-1", type: "SYSTEM" });
    });

    it("не разблокирует достижение повторно, если оно уже получено", async () => {
      mockedPrisma.post.count.mockResolvedValue(1);
      mockedPrisma.achievement.findUnique.mockResolvedValue({ id: "ach-1", slug: "first-post" });
      mockedPrisma.userAchievement.findUnique.mockResolvedValue({ id: "existing" });

      await service.checkPostMilestones("user-1");

      expect(mockedPrisma.userAchievement.create).not.toHaveBeenCalled();
      expect(mockedPrisma.user.update).not.toHaveBeenCalled();
    });
  });
});
