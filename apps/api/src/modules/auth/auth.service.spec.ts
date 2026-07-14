import { Test } from "@nestjs/testing";
import { JwtService } from "@nestjs/jwt";
import { ConfigService } from "@nestjs/config";
import { BadRequestException, ConflictException, UnauthorizedException } from "@nestjs/common";
import * as argon2 from "argon2";
import { prisma } from "@iskra-hub/database";
import { AuthService } from "./auth.service";
import { MailService } from "../mail/mail.service";

jest.mock("@iskra-hub/database", () => ({
  prisma: {
    user: {
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    refreshToken: {
      create: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    passwordResetToken: {
      create: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    emailVerificationToken: {
      create: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
    },
  },
}));

jest.mock("argon2");

const mockedPrisma = prisma as unknown as {
  user: Record<string, jest.Mock>;
  refreshToken: Record<string, jest.Mock>;
  passwordResetToken: Record<string, jest.Mock>;
  emailVerificationToken: Record<string, jest.Mock>;
};
const mockedArgon2 = argon2 as jest.Mocked<typeof argon2>;

describe("AuthService", () => {
  let service: AuthService;
  let mailService: {
    sendPasswordResetEmail: jest.Mock;
    sendOAuthAccountNotice: jest.Mock;
    sendVerificationEmail: jest.Mock;
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    mailService = {
      sendPasswordResetEmail: jest.fn(),
      sendOAuthAccountNotice: jest.fn(),
      sendVerificationEmail: jest.fn(),
    };
    mockedPrisma.emailVerificationToken.create.mockResolvedValue({});

    const moduleRef = await Test.createTestingModule({
      providers: [
        AuthService,
        {
          provide: JwtService,
          useValue: { sign: jest.fn().mockReturnValue("signed.jwt.token"), verify: jest.fn() },
        },
        {
          provide: ConfigService,
          useValue: { get: jest.fn().mockReturnValue("test-secret") },
        },
        { provide: MailService, useValue: mailService },
      ],
    }).compile();

    service = moduleRef.get(AuthService);
  });

  describe("register", () => {
    it("создаёт пользователя и выдаёт токены, если email и username свободны", async () => {
      mockedPrisma.user.findFirst.mockResolvedValue(null);
      mockedArgon2.hash.mockResolvedValue("hashed-password" as never);
      mockedPrisma.user.create.mockResolvedValue({
        id: "user-1",
        email: "new@example.com",
        role: "USER",
      });
      mockedPrisma.refreshToken.create.mockResolvedValue({});

      const result = await service.register({
        email: "new@example.com",
        username: "newuser",
        displayName: "New User",
        password: "plaintext",
      } as any);

      expect(result).toEqual({
        accessToken: "signed.jwt.token",
        refreshToken: "signed.jwt.token",
        userId: "user-1",
      });
      expect(mockedPrisma.user.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ email: "new@example.com", passwordHash: "hashed-password" }),
      });
      expect(mockedPrisma.emailVerificationToken.create).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ userId: "user-1" }) }),
      );
      expect(mailService.sendVerificationEmail).toHaveBeenCalledWith(
        "new@example.com",
        expect.stringContaining("/verify-email?token="),
      );
    });

    it("бросает ConflictException, если email уже занят", async () => {
      mockedPrisma.user.findFirst.mockResolvedValue({
        email: "taken@example.com",
        username: "other",
      });

      await expect(
        service.register({
          email: "taken@example.com",
          username: "newuser",
          displayName: "New User",
          password: "plaintext",
        } as any),
      ).rejects.toThrow(ConflictException);

      expect(mockedPrisma.user.create).not.toHaveBeenCalled();
    });
  });

  describe("validateOAuthUser", () => {
    it("создаёт нового пользователя с сразу подтверждённым email", async () => {
      mockedPrisma.user.findUnique.mockResolvedValue(null);
      mockedPrisma.user.findUnique.mockResolvedValueOnce(null); // поиск по email — не найден
      mockedPrisma.user.findUnique.mockResolvedValueOnce(null); // проверка занятости username
      mockedPrisma.user.create.mockResolvedValue({
        id: "user-1",
        email: "oauth@example.com",
        role: "USER",
        bannedAt: null,
      });
      mockedPrisma.refreshToken.create.mockResolvedValue({});

      await service.validateOAuthUser({
        email: "oauth@example.com",
        displayName: "OAuth User",
        provider: "GOOGLE",
      });

      expect(mockedPrisma.user.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ email: "oauth@example.com", emailVerifiedAt: expect.any(Date) }),
      });
      // OAuth-регистрация не должна слать письмо подтверждения — оно уже не нужно
      expect(mailService.sendVerificationEmail).not.toHaveBeenCalled();
    });
  });

  describe("validateLocalUser", () => {
    it("возвращает пользователя без passwordHash при верном пароле", async () => {
      mockedPrisma.user.findUnique.mockResolvedValue({
        id: "user-1",
        email: "a@b.com",
        passwordHash: "hashed",
        bannedAt: null,
      });
      mockedArgon2.verify.mockResolvedValue(true as never);

      const result = await service.validateLocalUser("a@b.com", "correct-password");

      expect(result).toEqual({ id: "user-1", email: "a@b.com", bannedAt: null });
      expect((result as any).passwordHash).toBeUndefined();
    });

    it("возвращает null при неверном пароле", async () => {
      mockedPrisma.user.findUnique.mockResolvedValue({
        id: "user-1",
        email: "a@b.com",
        passwordHash: "hashed",
        bannedAt: null,
      });
      mockedArgon2.verify.mockResolvedValue(false as never);

      const result = await service.validateLocalUser("a@b.com", "wrong-password");

      expect(result).toBeNull();
    });

    it("возвращает null, если пользователь не найден", async () => {
      mockedPrisma.user.findUnique.mockResolvedValue(null);

      const result = await service.validateLocalUser("missing@b.com", "any");

      expect(result).toBeNull();
    });

    it("бросает UnauthorizedException для забаненного пользователя", async () => {
      mockedPrisma.user.findUnique.mockResolvedValue({
        id: "user-1",
        email: "a@b.com",
        passwordHash: "hashed",
        bannedAt: new Date(),
        banReason: "спам",
      });
      mockedArgon2.verify.mockResolvedValue(true as never);

      await expect(service.validateLocalUser("a@b.com", "correct-password")).rejects.toThrow(
        UnauthorizedException,
      );
    });
  });

  describe("issueTokens (jti)", () => {
    it("выдаёт разные refresh-токены для одного пользователя даже при идентичном payload", async () => {
      mockedPrisma.user.findFirst.mockResolvedValue(null);
      mockedArgon2.hash.mockResolvedValue("hashed-password" as never);
      mockedPrisma.user.create.mockResolvedValue({ id: "user-1", email: "a@b.com", role: "USER" });
      mockedPrisma.refreshToken.create.mockResolvedValue({});

      // sign эхом отдаёт payload — так видно, отличаются ли токены реально, а не только по placeholder-строке
      const signMock = (service as any).jwtService.sign as jest.Mock;
      signMock.mockImplementation((payload: any) => JSON.stringify(payload));

      const dto = { email: "a@b.com", username: "u", displayName: "U", password: "p" } as any;
      const first = await service.register(dto);
      const second = await service.register(dto);

      expect(first.refreshToken).not.toBe(second.refreshToken);

      // Не только jti отличается — sub/email/role остаются теми же самыми
      const firstPayload = JSON.parse(first.refreshToken);
      const secondPayload = JSON.parse(second.refreshToken);
      expect(firstPayload.sub).toBe(secondPayload.sub);
      expect(firstPayload.jti).not.toBe(secondPayload.jti);
    });
  });

  describe("refresh", () => {
    const jwtServiceMock = () => (service as any).jwtService as { verify: jest.Mock; sign: jest.Mock };

    it("ротирует refresh token и выдаёт новую пару при валидном токене", async () => {
      jwtServiceMock().verify.mockReturnValue({ sub: "user-1", email: "a@b.com", role: "USER" });
      mockedPrisma.refreshToken.findUnique.mockResolvedValue({
        id: "token-1",
        revokedAt: null,
        expiresAt: new Date(Date.now() + 60_000),
      });
      mockedPrisma.user.findUnique.mockResolvedValue({ id: "user-1", bannedAt: null });
      mockedPrisma.refreshToken.update.mockResolvedValue({});
      mockedPrisma.refreshToken.create.mockResolvedValue({});

      const result = await service.refresh("old-refresh-token");

      expect(mockedPrisma.refreshToken.update).toHaveBeenCalledWith({
        where: { id: "token-1" },
        data: { revokedAt: expect.any(Date) },
      });
      expect(result.accessToken).toBe("signed.jwt.token");
    });

    it("бросает UnauthorizedException при невалидной подписи токена", async () => {
      jwtServiceMock().verify.mockImplementation(() => {
        throw new Error("invalid signature");
      });

      await expect(service.refresh("garbage-token")).rejects.toThrow(UnauthorizedException);
    });

    it("бросает UnauthorizedException и отзывает ВСЕ токены пользователя при повторном использовании отозванного токена", async () => {
      jwtServiceMock().verify.mockReturnValue({ sub: "user-1", email: "a@b.com", role: "USER" });
      mockedPrisma.refreshToken.findUnique.mockResolvedValue({
        id: "token-1",
        userId: "user-1",
        revokedAt: new Date(),
        expiresAt: new Date(Date.now() + 60_000),
      });
      mockedPrisma.refreshToken.updateMany.mockResolvedValue({});

      await expect(service.refresh("revoked-token")).rejects.toThrow(UnauthorizedException);

      expect(mockedPrisma.refreshToken.updateMany).toHaveBeenCalledWith({
        where: { userId: "user-1", revokedAt: null },
        data: { revokedAt: expect.any(Date) },
      });
    });

    it("бросает UnauthorizedException для просроченного токена", async () => {
      jwtServiceMock().verify.mockReturnValue({ sub: "user-1", email: "a@b.com", role: "USER" });
      mockedPrisma.refreshToken.findUnique.mockResolvedValue({
        id: "token-1",
        revokedAt: null,
        expiresAt: new Date(Date.now() - 60_000),
      });

      await expect(service.refresh("expired-token")).rejects.toThrow(UnauthorizedException);
    });
  });

  describe("requestPasswordReset", () => {
    it("ничего не делает, если email не найден (защита от enumeration)", async () => {
      mockedPrisma.user.findUnique.mockResolvedValue(null);

      await service.requestPasswordReset("ghost@example.com");

      expect(mockedPrisma.passwordResetToken.create).not.toHaveBeenCalled();
      expect(mailService.sendPasswordResetEmail).not.toHaveBeenCalled();
    });

    it("шлёт уведомление про OAuth вместо ссылки, если у пользователя нет пароля", async () => {
      mockedPrisma.user.findUnique.mockResolvedValue({
        id: "user-1",
        email: "a@b.com",
        passwordHash: null,
        provider: "GOOGLE",
      });

      await service.requestPasswordReset("a@b.com");

      expect(mockedPrisma.passwordResetToken.create).not.toHaveBeenCalled();
      expect(mailService.sendOAuthAccountNotice).toHaveBeenCalledWith("a@b.com", "GOOGLE");
      expect(mailService.sendPasswordResetEmail).not.toHaveBeenCalled();
    });

    it("создаёт токен и шлёт письмо со ссылкой для локального аккаунта", async () => {
      mockedPrisma.user.findUnique.mockResolvedValue({
        id: "user-1",
        email: "a@b.com",
        passwordHash: "hashed",
        provider: "LOCAL",
      });
      mockedPrisma.passwordResetToken.create.mockResolvedValue({});

      await service.requestPasswordReset("a@b.com");

      expect(mockedPrisma.passwordResetToken.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ userId: "user-1", expiresAt: expect.any(Date) }),
        }),
      );
      expect(mailService.sendPasswordResetEmail).toHaveBeenCalledWith(
        "a@b.com",
        expect.stringContaining("/reset-password?token="),
      );
    });

    it("использует origin запроса, если он входит в белый список CLIENT_URL", async () => {
      const configMock = (service as any).config as { get: jest.Mock };
      configMock.get.mockImplementation((key: string) =>
        key === "CLIENT_URL" ? "http://localhost:3000,http://192.168.1.217:3000" : "test-secret",
      );
      mockedPrisma.user.findUnique.mockResolvedValue({
        id: "user-1",
        email: "a@b.com",
        passwordHash: "hashed",
        provider: "LOCAL",
      });
      mockedPrisma.passwordResetToken.create.mockResolvedValue({});

      await service.requestPasswordReset("a@b.com", "http://192.168.1.217:3000");

      expect(mailService.sendPasswordResetEmail).toHaveBeenCalledWith(
        "a@b.com",
        expect.stringMatching(/^http:\/\/192\.168\.1\.217:3000\/reset-password\?token=/),
      );
    });

    it("игнорирует origin вне белого списка CLIENT_URL и берёт первый по умолчанию", async () => {
      const configMock = (service as any).config as { get: jest.Mock };
      configMock.get.mockImplementation((key: string) =>
        key === "CLIENT_URL" ? "http://localhost:3000,http://192.168.1.217:3000" : "test-secret",
      );
      mockedPrisma.user.findUnique.mockResolvedValue({
        id: "user-1",
        email: "a@b.com",
        passwordHash: "hashed",
        provider: "LOCAL",
      });
      mockedPrisma.passwordResetToken.create.mockResolvedValue({});

      await service.requestPasswordReset("a@b.com", "http://evil.example.com");

      expect(mailService.sendPasswordResetEmail).toHaveBeenCalledWith(
        "a@b.com",
        expect.stringMatching(/^http:\/\/localhost:3000\/reset-password\?token=/),
      );
    });
  });

  describe("adminGeneratePasswordResetLink", () => {
    it("бросает BadRequestException, если пользователь не найден", async () => {
      mockedPrisma.user.findUnique.mockResolvedValue(null);

      await expect(service.adminGeneratePasswordResetLink("ghost-id")).rejects.toThrow(
        BadRequestException,
      );
    });

    it("возвращает oauthOnly вместо ссылки для OAuth-аккаунта", async () => {
      mockedPrisma.user.findUnique.mockResolvedValue({
        id: "user-1",
        passwordHash: null,
        provider: "GITHUB",
      });

      const result = await service.adminGeneratePasswordResetLink("user-1");

      expect(result).toEqual({ oauthOnly: true, provider: "GITHUB" });
      expect(mockedPrisma.passwordResetToken.create).not.toHaveBeenCalled();
    });

    it("создаёт токен и возвращает ссылку для локального аккаунта", async () => {
      mockedPrisma.user.findUnique.mockResolvedValue({
        id: "user-1",
        passwordHash: "hashed",
        provider: "LOCAL",
      });
      mockedPrisma.passwordResetToken.create.mockResolvedValue({});

      const result = await service.adminGeneratePasswordResetLink("user-1");

      expect(result.oauthOnly).toBe(false);
      expect((result as any).resetUrl).toContain("/reset-password?token=");
      expect(mockedPrisma.passwordResetToken.create).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ userId: "user-1" }) }),
      );
    });
  });

  describe("resetPassword", () => {
    it("бросает BadRequestException, если токен не найден", async () => {
      mockedPrisma.passwordResetToken.findUnique.mockResolvedValue(null);

      await expect(service.resetPassword("bad-token", "NewPass123!")).rejects.toThrow(
        BadRequestException,
      );
      expect(mockedPrisma.user.update).not.toHaveBeenCalled();
    });

    it("бросает BadRequestException, если токен уже использован", async () => {
      mockedPrisma.passwordResetToken.findUnique.mockResolvedValue({
        id: "reset-1",
        userId: "user-1",
        usedAt: new Date(),
        expiresAt: new Date(Date.now() + 60_000),
      });

      await expect(service.resetPassword("used-token", "NewPass123!")).rejects.toThrow(
        BadRequestException,
      );
    });

    it("бросает BadRequestException, если токен просрочен", async () => {
      mockedPrisma.passwordResetToken.findUnique.mockResolvedValue({
        id: "reset-1",
        userId: "user-1",
        usedAt: null,
        expiresAt: new Date(Date.now() - 60_000),
      });

      await expect(service.resetPassword("expired-token", "NewPass123!")).rejects.toThrow(
        BadRequestException,
      );
    });

    it("меняет пароль, помечает токен использованным и отзывает все сессии", async () => {
      mockedPrisma.passwordResetToken.findUnique.mockResolvedValue({
        id: "reset-1",
        userId: "user-1",
        usedAt: null,
        expiresAt: new Date(Date.now() + 60_000),
      });
      mockedArgon2.hash.mockResolvedValue("new-hashed-password" as never);
      mockedPrisma.user.update.mockResolvedValue({});
      mockedPrisma.passwordResetToken.update.mockResolvedValue({});
      mockedPrisma.refreshToken.updateMany.mockResolvedValue({});

      await service.resetPassword("valid-token", "NewPass123!");

      expect(mockedPrisma.user.update).toHaveBeenCalledWith({
        where: { id: "user-1" },
        data: { passwordHash: "new-hashed-password" },
      });
      expect(mockedPrisma.passwordResetToken.update).toHaveBeenCalledWith({
        where: { id: "reset-1" },
        data: { usedAt: expect.any(Date) },
      });
      expect(mockedPrisma.refreshToken.updateMany).toHaveBeenCalledWith({
        where: { userId: "user-1", revokedAt: null },
        data: { revokedAt: expect.any(Date) },
      });
    });
  });

  describe("verifyEmail", () => {
    it("бросает BadRequestException, если токен не найден", async () => {
      mockedPrisma.emailVerificationToken.findUnique.mockResolvedValue(null);

      await expect(service.verifyEmail("bad-token")).rejects.toThrow(BadRequestException);
      expect(mockedPrisma.user.update).not.toHaveBeenCalled();
    });

    it("бросает BadRequestException, если токен уже использован или просрочен", async () => {
      mockedPrisma.emailVerificationToken.findUnique.mockResolvedValue({
        id: "verify-1",
        userId: "user-1",
        usedAt: new Date(),
        expiresAt: new Date(Date.now() + 60_000),
      });

      await expect(service.verifyEmail("used-token")).rejects.toThrow(BadRequestException);
    });

    it("подтверждает email и помечает токен использованным", async () => {
      mockedPrisma.emailVerificationToken.findUnique.mockResolvedValue({
        id: "verify-1",
        userId: "user-1",
        usedAt: null,
        expiresAt: new Date(Date.now() + 60_000),
      });
      mockedPrisma.user.update.mockResolvedValue({});
      mockedPrisma.emailVerificationToken.update.mockResolvedValue({});

      await service.verifyEmail("valid-token");

      expect(mockedPrisma.user.update).toHaveBeenCalledWith({
        where: { id: "user-1" },
        data: { emailVerifiedAt: expect.any(Date) },
      });
      expect(mockedPrisma.emailVerificationToken.update).toHaveBeenCalledWith({
        where: { id: "verify-1" },
        data: { usedAt: expect.any(Date) },
      });
    });
  });

  describe("resendVerificationEmail", () => {
    it("бросает BadRequestException, если пользователь не найден", async () => {
      mockedPrisma.user.findUnique.mockResolvedValue(null);

      await expect(service.resendVerificationEmail("ghost-id")).rejects.toThrow(BadRequestException);
    });

    it("ничего не делает, если email уже подтверждён", async () => {
      mockedPrisma.user.findUnique.mockResolvedValue({ id: "user-1", emailVerifiedAt: new Date() });

      await service.resendVerificationEmail("user-1");

      expect(mockedPrisma.emailVerificationToken.create).not.toHaveBeenCalled();
      expect(mailService.sendVerificationEmail).not.toHaveBeenCalled();
    });

    it("шлёт новий лист, если email ще не підтверджено", async () => {
      mockedPrisma.user.findUnique.mockResolvedValue({
        id: "user-1",
        email: "a@b.com",
        emailVerifiedAt: null,
      });

      await service.resendVerificationEmail("user-1");

      expect(mockedPrisma.emailVerificationToken.create).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ userId: "user-1" }) }),
      );
      expect(mailService.sendVerificationEmail).toHaveBeenCalledWith(
        "a@b.com",
        expect.stringContaining("/verify-email?token="),
      );
    });
  });
});
