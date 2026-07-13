import { Injectable } from "@nestjs/common";
import { prisma } from "@iskra-hub/database";
import { NotificationsService } from "../notifications/notifications.service";

@Injectable()
export class AchievementsService {
  constructor(private notifications: NotificationsService) {}

  // Вызывается после действий, которые могут разблокировать достижение.
  // Проверяем только релевантные условия, а не все сразу — дешевле по запросам.
  async checkPostMilestones(userId: string) {
    const postCount = await prisma.post.count({ where: { authorId: userId, isDraft: false } });
    if (postCount === 1) await this.unlock(userId, "first-post");
    if (postCount === 10) await this.unlock(userId, "ten-posts");
  }

  async checkLikeMilestones(authorId: string) {
    const totalLikes = await prisma.like.count({ where: { post: { authorId } } });
    if (totalLikes === 100) await this.unlock(authorId, "hundred-likes");
  }

  async checkFollowerMilestones(userId: string) {
    const followerCount = await prisma.follow.count({ where: { followingId: userId } });
    if (followerCount === 10) await this.unlock(userId, "ten-followers");
  }

  private async unlock(userId: string, slug: string) {
    const achievement = await prisma.achievement.findUnique({ where: { slug } });
    if (!achievement) return;

    const existing = await prisma.userAchievement.findUnique({
      where: { userId_achievementId: { userId, achievementId: achievement.id } },
    });
    if (existing) return;

    await prisma.userAchievement.create({ data: { userId, achievementId: achievement.id } });

    // Немного XP в награду; уровень — простая формула на основе накопленного XP
    const updated = await prisma.user.update({
      where: { id: userId },
      data: { xp: { increment: 50 } },
      select: { xp: true, level: true },
    });

    await this.notifications.notify({
      recipientId: userId,
      // actorId не указываем — это системное уведомление, не от другого пользователя
      type: "ACHIEVEMENT",
      entityId: achievement.id,
    });

    await this.maybeLevelUp(userId, updated.xp, updated.level);
  }

  private async maybeLevelUp(userId: string, xp: number, currentLevel: number) {
    const computedLevel = Math.floor(xp / 100) + 1;
    if (computedLevel <= currentLevel) return;

    await prisma.user.update({ where: { id: userId }, data: { level: computedLevel } });
    await this.notifications.notify({ recipientId: userId, type: "SYSTEM" });
  }
}
