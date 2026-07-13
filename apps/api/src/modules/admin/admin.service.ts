import { Injectable } from "@nestjs/common";
import { prisma, ReportStatus } from "@iskra-hub/database";

@Injectable()
export class AdminService {
  async getStats() {
    const [totalUsers, totalPosts, totalComments, pendingReports, bannedUsers, newUsersLast7d] =
      await Promise.all([
        prisma.user.count(),
        prisma.post.count({ where: { isDraft: false } }),
        prisma.comment.count(),
        prisma.report.count({ where: { status: "PENDING" } }),
        prisma.user.count({ where: { bannedAt: { not: null } } }),
        prisma.user.count({ where: { createdAt: { gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) } } }),
      ]);

    return { totalUsers, totalPosts, totalComments, pendingReports, bannedUsers, newUsersLast7d };
  }

  async getReports(status: ReportStatus = "PENDING") {
    return prisma.report.findMany({
      where: { status },
      include: {
        reporter: { select: { id: true, username: true, displayName: true } },
        reportedUser: { select: { id: true, username: true, displayName: true, avatarUrl: true } },
      },
      orderBy: { createdAt: "desc" },
    });
  }

  async resolveReport(reportId: string, status: "RESOLVED" | "DISMISSED") {
    await prisma.report.update({ where: { id: reportId }, data: { status } });
    return { success: true };
  }

  async logAction(adminId: string, action: string, targetId?: string, metadata?: Record<string, unknown>) {
    await prisma.adminActionLog.create({ data: { adminId, action, targetId, metadata: metadata as any } });
  }

  async getActionLogs(cursor?: string, take = 30): Promise<any> {
    const logs = await prisma.adminActionLog.findMany({
      include: { admin: { select: { username: true, displayName: true } } },
      orderBy: { createdAt: "desc" },
      take: take + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    });
    const hasMore = logs.length > take;
    const items = hasMore ? logs.slice(0, take) : logs;
    return { items, nextCursor: hasMore ? items[items.length - 1].id : null };
  }
}
