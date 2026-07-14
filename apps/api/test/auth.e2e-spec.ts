import { Test } from "@nestjs/testing";
import { INestApplication, ValidationPipe } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import cookieParser from "cookie-parser";
import request from "supertest";
import * as argon2 from "argon2";
import { prisma } from "@iskra-hub/database";
import { AuthModule } from "../src/modules/auth/auth.module";

// Полноценный HTTP-пайплайн (ValidationPipe, cookie-parser, passport guards),
// но без реальной инфраструктуры: prisma и argon2 замоканы, JWT-секреты — тестовые константы.
jest.mock("@iskra-hub/database", () => ({
  prisma: {
    user: {
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
    },
    refreshToken: {
      create: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    emailVerificationToken: {
      create: jest.fn(),
    },
  },
}));

jest.mock("argon2");

const mockedPrisma = prisma as unknown as {
  user: Record<string, jest.Mock>;
  refreshToken: Record<string, jest.Mock>;
  emailVerificationToken: Record<string, jest.Mock>;
};
const mockedArgon2 = argon2 as jest.Mocked<typeof argon2>;

function extractRefreshCookie(res: request.Response): string {
  const cookies = res.headers["set-cookie"];
  const raw = Array.isArray(cookies) ? cookies : [cookies];
  const match = raw.find((c: string) => c?.startsWith("iskra_refresh_token="));
  if (!match) throw new Error("refresh cookie не найден в ответе");
  return match.split(";")[0];
}

describe("Auth (e2e)", () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleFixture = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          ignoreEnvFile: true,
          load: [
            () => ({
              JWT_ACCESS_SECRET: "e2e-access-secret",
              JWT_REFRESH_SECRET: "e2e-refresh-secret",
            }),
          ],
        }),
        AuthModule,
      ],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.use(cookieParser());
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe("POST /auth/register", () => {
    it("201: регистрирует пользователя и ставит refresh-cookie", async () => {
      mockedPrisma.user.findFirst.mockResolvedValue(null);
      mockedArgon2.hash.mockResolvedValue("hashed" as never);
      mockedPrisma.user.create.mockResolvedValue({
        id: "user-1",
        email: "new@example.com",
        role: "USER",
      });
      mockedPrisma.refreshToken.create.mockResolvedValue({});
      mockedPrisma.emailVerificationToken.create.mockResolvedValue({});

      const res = await request(app.getHttpServer()).post("/auth/register").send({
        email: "new@example.com",
        username: "newuser",
        displayName: "New User",
        password: "Passw0rd!",
      });

      expect(res.status).toBe(201);
      expect(res.body).toEqual({ accessToken: expect.any(String), userId: "user-1" });
      expect(extractRefreshCookie(res)).toMatch(/^iskra_refresh_token=/);
    });

    it("400: отклоняет слабый пароль до вызова сервиса", async () => {
      const res = await request(app.getHttpServer()).post("/auth/register").send({
        email: "new@example.com",
        username: "newuser",
        displayName: "New User",
        password: "weak",
      });

      expect(res.status).toBe(400);
      expect(mockedPrisma.user.create).not.toHaveBeenCalled();
    });

    it("409: конфликт при занятом email", async () => {
      mockedPrisma.user.findFirst.mockResolvedValue({
        email: "taken@example.com",
        username: "other",
      });

      const res = await request(app.getHttpServer()).post("/auth/register").send({
        email: "taken@example.com",
        username: "newuser",
        displayName: "New User",
        password: "Passw0rd!",
      });

      expect(res.status).toBe(409);
    });
  });

  describe("POST /auth/login", () => {
    it("200: логинит при верном пароле и ставит refresh-cookie", async () => {
      mockedPrisma.user.findUnique.mockResolvedValue({
        id: "user-1",
        email: "a@b.com",
        role: "USER",
        passwordHash: "hashed",
        bannedAt: null,
      });
      mockedArgon2.verify.mockResolvedValue(true as never);
      mockedPrisma.refreshToken.create.mockResolvedValue({});

      const res = await request(app.getHttpServer())
        .post("/auth/login")
        .send({ email: "a@b.com", password: "Passw0rd!" });

      expect(res.status).toBe(201);
      expect(res.body.accessToken).toEqual(expect.any(String));
      expect(extractRefreshCookie(res)).toMatch(/^iskra_refresh_token=/);
    });

    it("401: отклоняет неверный пароль", async () => {
      mockedPrisma.user.findUnique.mockResolvedValue({
        id: "user-1",
        email: "a@b.com",
        passwordHash: "hashed",
        bannedAt: null,
      });
      mockedArgon2.verify.mockResolvedValue(false as never);

      const res = await request(app.getHttpServer())
        .post("/auth/login")
        .send({ email: "a@b.com", password: "wrong" });

      expect(res.status).toBe(401);
    });
  });

  describe("POST /auth/refresh", () => {
    it("201: ротирует валидный refresh-токен", async () => {
      // Сначала логинимся по-настоящему, чтобы получить реально подписанный refresh-токен
      mockedPrisma.user.findUnique.mockResolvedValue({
        id: "user-1",
        email: "a@b.com",
        role: "USER",
        passwordHash: "hashed",
        bannedAt: null,
      });
      mockedArgon2.verify.mockResolvedValue(true as never);
      mockedPrisma.refreshToken.create.mockResolvedValue({});

      const loginRes = await request(app.getHttpServer())
        .post("/auth/login")
        .send({ email: "a@b.com", password: "Passw0rd!" });
      const cookie = extractRefreshCookie(loginRes);

      mockedPrisma.refreshToken.findUnique.mockResolvedValue({
        id: "token-1",
        revokedAt: null,
        expiresAt: new Date(Date.now() + 60_000),
      });
      mockedPrisma.refreshToken.update.mockResolvedValue({});

      const res = await request(app.getHttpServer()).post("/auth/refresh").set("Cookie", cookie);

      expect(res.status).toBe(201);
      expect(res.body.accessToken).toEqual(expect.any(String));
      expect(mockedPrisma.refreshToken.update).toHaveBeenCalledWith({
        where: { id: "token-1" },
        data: { revokedAt: expect.any(Date) },
      });
    });

    it("401: отклоняет запрос без refresh-cookie", async () => {
      const res = await request(app.getHttpServer()).post("/auth/refresh");

      expect(res.status).toBe(401);
    });
  });
});

describe("Auth rate limiting (e2e)", () => {
  // Отдельный инстанс приложения — свой, ещё не тронутый throttler-бакет,
  // чтобы не зависеть от количества запросов в других тестах файла
  let app: INestApplication;

  beforeAll(async () => {
    const moduleFixture = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          ignoreEnvFile: true,
          load: [
            () => ({
              JWT_ACCESS_SECRET: "e2e-access-secret",
              JWT_REFRESH_SECRET: "e2e-refresh-secret",
            }),
          ],
        }),
        AuthModule,
      ],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.use(cookieParser());
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it("429: блокирует после превышения лимита в 5 запросов/60с на /auth/login", async () => {
    mockedPrisma.user.findUnique.mockResolvedValue({
      id: "user-1",
      email: "a@b.com",
      passwordHash: "hashed",
      bannedAt: null,
    });
    mockedArgon2.verify.mockResolvedValue(false as never);

    const attempts = await Promise.all(
      Array.from({ length: 6 }, () =>
        request(app.getHttpServer()).post("/auth/login").send({ email: "a@b.com", password: "wrong" }),
      ),
    );

    const statuses = attempts.map((r) => r.status).sort();
    expect(statuses.filter((s) => s === 429).length).toBeGreaterThanOrEqual(1);
    expect(statuses.filter((s) => s === 401).length).toBeLessThanOrEqual(5);
  });
});
