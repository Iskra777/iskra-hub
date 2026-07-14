import { Test } from "@nestjs/testing";
import { BadRequestException, NotFoundException } from "@nestjs/common";
import { prisma } from "@iskra-hub/database";
import { AdminUsersService } from "./admin-users.service";

jest.mock("@iskra-hub/database", () => ({
  prisma: {
    user: {
      findUnique: jest.fn(),
      update: jest.fn(),
      count: jest.fn(),
    },
  },
}));

const mockedPrisma = prisma as unknown as {
  user: Record<string, jest.Mock>;
};

describe("AdminUsersService", () => {
  let service: AdminUsersService;

  beforeEach(async () => {
    jest.clearAllMocks();

    const moduleRef = await Test.createTestingModule({
      providers: [AdminUsersService],
    }).compile();

    service = moduleRef.get(AdminUsersService);
  });

  describe("changeRole", () => {
    it("бросает BadRequestException при попытке сменить собственную роль", async () => {
      await expect(service.changeRole("admin-1", "admin-1", "USER")).rejects.toThrow(
        BadRequestException,
      );
      expect(mockedPrisma.user.findUnique).not.toHaveBeenCalled();
    });

    it("бросает NotFoundException, если целевой пользователь не найден", async () => {
      mockedPrisma.user.findUnique.mockResolvedValue(null);

      await expect(service.changeRole("admin-1", "ghost-id", "MODERATOR")).rejects.toThrow(
        NotFoundException,
      );
    });

    it("бросает BadRequestException при попытке разжаловать единственного администратора", async () => {
      mockedPrisma.user.findUnique.mockResolvedValue({ id: "user-2", role: "ADMIN" });
      mockedPrisma.user.count.mockResolvedValue(1);

      await expect(service.changeRole("admin-1", "user-2", "USER")).rejects.toThrow(
        BadRequestException,
      );
      expect(mockedPrisma.user.update).not.toHaveBeenCalled();
    });

    it("разрешает разжаловать администратора, если он не последний", async () => {
      mockedPrisma.user.findUnique.mockResolvedValue({ id: "user-2", role: "ADMIN" });
      mockedPrisma.user.count.mockResolvedValue(2);
      mockedPrisma.user.update.mockResolvedValue({ id: "user-2", role: "USER" });

      const result = await service.changeRole("admin-1", "user-2", "USER");

      expect(result).toEqual({ id: "user-2", role: "USER" });
    });

    it("не проверяет количество админов, если целевой пользователь не ADMIN", async () => {
      mockedPrisma.user.findUnique.mockResolvedValue({ id: "user-2", role: "USER" });
      mockedPrisma.user.update.mockResolvedValue({ id: "user-2", role: "MODERATOR" });

      await service.changeRole("admin-1", "user-2", "MODERATOR");

      expect(mockedPrisma.user.count).not.toHaveBeenCalled();
    });

    it("разрешает повысить администратора до другой роли, если это НЕ понижение с ADMIN", async () => {
      // Смена MODERATOR -> ADMIN не требует проверки "последнего админа"
      mockedPrisma.user.findUnique.mockResolvedValue({ id: "user-2", role: "MODERATOR" });
      mockedPrisma.user.update.mockResolvedValue({ id: "user-2", role: "ADMIN" });

      await service.changeRole("admin-1", "user-2", "ADMIN");

      expect(mockedPrisma.user.count).not.toHaveBeenCalled();
      expect(mockedPrisma.user.update).toHaveBeenCalledWith({
        where: { id: "user-2" },
        data: { role: "ADMIN" },
      });
    });
  });
});
