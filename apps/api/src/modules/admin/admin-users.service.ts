import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { prisma, Role } from "@iskra-hub/database";

@Injectable()
export class AdminUsersService {
  async list(params: { search?: string; role?: Role; cursor?: string; take?: number }) {
    const { search, role, cursor, take = 30 } = params;

    const users = await prisma.user.findMany({
      where: {
        ...(role ? { role } : {}),
        ...(search
          ? {
              OR: [
                { username: { contains: search, mode: "insensitive" } },
                { email: { contains: search, mode: "insensitive" } },
              ],
            }
          : {}),
      },
      select: {
        id: true,
        username: true,
        displayName: true,
        email: true,
        avatarUrl: true,
        role: true,
        bannedAt: true,
        createdAt: true,
        _count: { select: { posts: true, reportsReceived: true } },
      },
      orderBy: { createdAt: "desc" },
      take: take + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    });

    const hasMore = users.length > take;
    const items = hasMore ? users.slice(0, take) : users;
    return { items, nextCursor: hasMore ? items[items.length - 1].id : null };
  }

  async ban(userId: string, reason: string) {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException("Пользователь не найден");
    if (user.role === "ADMIN") throw new BadRequestException("Нельзя заблокировать администратора");

    await prisma.$transaction([
      prisma.user.update({ where: { id: userId }, data: { bannedAt: new Date(), banReason: reason } }),
      // Немедленно отзываем все refresh-токены — пользователь разлогинится на всех устройствах
      prisma.refreshToken.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } }),
    ]);

    return { success: true };
  }

  async unban(userId: string) {
    await prisma.user.update({ where: { id: userId }, data: { bannedAt: null, banReason: null } });
    return { success: true };
  }

  async changeRole(actingAdminId: string, userId: string, role: Role) {
    if (actingAdminId === userId) {
      throw new BadRequestException("Не можна змінити власну роль");
    }

    const target = await prisma.user.findUnique({ where: { id: userId } });
    if (!target) throw new NotFoundException("Пользователь не найден");

    // Не даём разжаловать последнего администратора — иначе можно случайно
    // остаться без единого ADMIN-аккаунта в системе
    if (target.role === "ADMIN" && role !== "ADMIN") {
      const adminCount = await prisma.user.count({ where: { role: "ADMIN" } });
      if (adminCount <= 1) {
        throw new BadRequestException("Не можна понизити останнього адміністратора");
      }
    }

    const user = await prisma.user.update({ where: { id: userId }, data: { role } });
    return { id: user.id, role: user.role };
  }
}
