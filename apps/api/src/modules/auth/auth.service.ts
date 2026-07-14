import {
  BadRequestException,
  ConflictException,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { ConfigService } from "@nestjs/config";
import * as argon2 from "argon2";
import { createHash, randomBytes, randomUUID } from "crypto";
import { prisma } from "@iskra-hub/database";
import { RegisterDto } from "./dto/register.dto";
import { MailService } from "../mail/mail.service";

const PASSWORD_RESET_TTL_MS = 60 * 60 * 1000; // 1 час
const EMAIL_VERIFICATION_TTL_MS = 24 * 60 * 60 * 1000; // 24 часа

@Injectable()
export class AuthService {
  constructor(
    private jwtService: JwtService,
    private config: ConfigService,
    private mailService: MailService,
  ) {}

  async register(dto: RegisterDto, requestOrigin?: string) {
    const existing = await prisma.user.findFirst({
      where: { OR: [{ email: dto.email }, { username: dto.username }] },
    });
    if (existing) {
      throw new ConflictException(
        existing.email === dto.email
          ? "Пользователь с таким email уже существует"
          : "Username уже занят",
      );
    }

    const passwordHash = await argon2.hash(dto.password);

    const user = await prisma.user.create({
      data: {
        email: dto.email,
        username: dto.username,
        displayName: dto.displayName,
        passwordHash,
      },
    });

    const verifyUrl = await this.createVerificationLink(user.id, requestOrigin);
    await this.mailService.sendVerificationEmail(user.email, verifyUrl);

    return this.issueTokens(user.id, user.email, user.role);
  }

  async validateLocalUser(email: string, password: string) {
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user || !user.passwordHash) return null;

    const valid = await argon2.verify(user.passwordHash, password);
    if (!valid) return null;

    if (user.bannedAt) {
      throw new UnauthorizedException(
        `Аккаунт заблокирован. Причина: ${user.banReason ?? "не указана"}`,
      );
    }

    const { passwordHash, ...safeUser } = user;
    return safeUser;
  }

  async login(userId: string, email: string, role: string) {
    return this.issueTokens(userId, email, role);
  }

  // OAuth: находим или создаём пользователя по email
  async validateOAuthUser(profile: {
    email: string;
    displayName: string;
    avatarUrl?: string;
    provider: "GOOGLE" | "GITHUB";
  }) {
    let user = await prisma.user.findUnique({ where: { email: profile.email } });

    if (!user) {
      const baseUsername = profile.email.split("@")[0].replace(/[^a-zA-Z0-9_]/g, "");
      let username = baseUsername;
      let suffix = 0;
      while (await prisma.user.findUnique({ where: { username } })) {
        suffix++;
        username = `${baseUsername}${suffix}`;
      }

      user = await prisma.user.create({
        data: {
          email: profile.email,
          username,
          displayName: profile.displayName,
          avatarUrl: profile.avatarUrl,
          provider: profile.provider,
          // OAuth-провайдер уже подтвердил владение email на своей стороне
          emailVerifiedAt: new Date(),
        },
      });
    }

    if (user.bannedAt) {
      throw new UnauthorizedException(
        `Аккаунт заблокирован. Причина: ${user.banReason ?? "не указана"}`,
      );
    }

    return this.issueTokens(user.id, user.email, user.role);
  }

  private async issueTokens(userId: string, email: string, role: string) {
    const payload = { sub: userId, email, role };

    const accessToken = this.jwtService.sign(payload, {
      secret: this.config.get<string>("JWT_ACCESS_SECRET"),
      expiresIn: "15m",
    });

    // jti — иначе два refresh-токена, выданных в одну и ту же секунду одному
    // пользователю (напр. гонка параллельных /auth/refresh), будут байт-в-байт
    // идентичны и упадут на уникальном индексе tokenHash при сохранении
    const refreshToken = this.jwtService.sign(
      { ...payload, jti: randomUUID() },
      {
        secret: this.config.get<string>("JWT_REFRESH_SECRET"),
        expiresIn: "30d",
      },
    );

    // Храним не сам токен, а его хэш — если БД утечёт, токены нельзя будет использовать напрямую
    const tokenHash = createHash("sha256").update(refreshToken).digest("hex");
    await prisma.refreshToken.create({
      data: {
        userId,
        tokenHash,
        expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      },
    });

    return { accessToken, refreshToken, userId };
  }

  async refresh(oldRefreshToken: string) {
    let payload: any;
    try {
      payload = this.jwtService.verify(oldRefreshToken, {
        secret: this.config.get<string>("JWT_REFRESH_SECRET"),
      });
    } catch {
      throw new UnauthorizedException("Невалидный refresh token");
    }

    const tokenHash = createHash("sha256").update(oldRefreshToken).digest("hex");
    const stored = await prisma.refreshToken.findUnique({ where: { tokenHash } });

    if (!stored) {
      throw new UnauthorizedException("Сессия недействительна, войдите заново");
    }

    if (stored.revokedAt) {
      // Токен уже был использован (ротирован) ранее — повторная попытка означает,
      // что кто-то завладел старым токеном. Отзываем все сессии пользователя как меру предосторожности.
      await this.revokeAllSessions(stored.userId);
      throw new UnauthorizedException("Обнаружено повторное использование токена, все сессии отозваны");
    }

    if (stored.expiresAt < new Date()) {
      throw new UnauthorizedException("Сессия недействительна, войдите заново");
    }

    const user = await prisma.user.findUnique({ where: { id: payload.sub } });
    if (!user || user.bannedAt) {
      throw new UnauthorizedException("Сессия недействительна, войдите заново");
    }

    // Ротация: старый токен отзываем, выдаём новую пару (token rotation защищает от replay-атак)
    await prisma.refreshToken.update({
      where: { id: stored.id },
      data: { revokedAt: new Date() },
    });

    return this.issueTokens(payload.sub, payload.email, payload.role);
  }

  async logout(refreshToken: string) {
    const tokenHash = createHash("sha256").update(refreshToken).digest("hex");
    await prisma.refreshToken.updateMany({
      where: { tokenHash, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  // Всегда отвечаем одинаково независимо от того, что произошло внутри —
  // иначе по разнице ответов можно узнать, зарегистрирован ли email (user enumeration)
  async requestPasswordReset(email: string, requestOrigin?: string) {
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) return;

    if (!user.passwordHash) {
      await this.mailService.sendOAuthAccountNotice(user.email, user.provider as "GOOGLE" | "GITHUB");
      return;
    }

    const resetUrl = await this.createResetLink(user.id, requestOrigin);
    await this.mailService.sendPasswordResetEmail(user.email, resetUrl);
  }

  // Для адмін-панелі: поки немає верифікованого домену в Resend, реальні листи
  // йдуть лише на власну пошту адміна (sandbox-обмеження) — тож для решти користувачів
  // адмін генерує посилання тут і передає його вручну (напр. особисто чи іншим каналом)
  async adminGeneratePasswordResetLink(userId: string, requestOrigin?: string) {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new BadRequestException("Користувача не знайдено");

    if (!user.passwordHash) {
      return { oauthOnly: true as const, provider: user.provider };
    }

    const resetUrl = await this.createResetLink(user.id, requestOrigin);
    return { oauthOnly: false as const, resetUrl };
  }

  private async createResetLink(userId: string, requestOrigin?: string): Promise<string> {
    const rawToken = randomBytes(32).toString("hex");
    const tokenHash = createHash("sha256").update(rawToken).digest("hex");

    await prisma.passwordResetToken.create({
      data: {
        userId,
        tokenHash,
        expiresAt: new Date(Date.now() + PASSWORD_RESET_TTL_MS),
      },
    });

    return `${this.resolveClientOrigin(requestOrigin)}/reset-password?token=${rawToken}`;
  }

  private async createVerificationLink(userId: string, requestOrigin?: string): Promise<string> {
    const rawToken = randomBytes(32).toString("hex");
    const tokenHash = createHash("sha256").update(rawToken).digest("hex");

    await prisma.emailVerificationToken.create({
      data: {
        userId,
        tokenHash,
        expiresAt: new Date(Date.now() + EMAIL_VERIFICATION_TTL_MS),
      },
    });

    return `${this.resolveClientOrigin(requestOrigin)}/verify-email?token=${rawToken}`;
  }

  // CLIENT_URL может содержать несколько адресов через запятую (см. main.ts) — при
  // разработке это localhost + LAN IP одновременно (для теста с телефона). Берём origin
  // самого запроса, если он входит в этот список (напр. запрос пришёл с телефона по LAN IP),
  // иначе — первый адрес по умолчанию. Проверка по whitelist — иначе поддельный Origin
  // заголовок позволил бы получить письмо со ссылкой на чужой (фишинговый) домен.
  private resolveClientOrigin(requestOrigin?: string): string {
    const allowedOrigins = this.config.get<string>("CLIENT_URL")?.split(",").map((url) => url.trim()) ?? [];
    return (requestOrigin && allowedOrigins.includes(requestOrigin)) ? requestOrigin : allowedOrigins[0];
  }

  async resetPassword(rawToken: string, newPassword: string) {
    const tokenHash = createHash("sha256").update(rawToken).digest("hex");
    const stored = await prisma.passwordResetToken.findUnique({ where: { tokenHash } });

    if (!stored || stored.usedAt || stored.expiresAt < new Date()) {
      throw new BadRequestException("Посилання недійсне або застаріло");
    }

    const passwordHash = await argon2.hash(newPassword);

    await prisma.user.update({
      where: { id: stored.userId },
      data: { passwordHash },
    });

    await prisma.passwordResetToken.update({
      where: { id: stored.id },
      data: { usedAt: new Date() },
    });

    // Скидання пароля — привід відкликати всі активні сесії (напр. якщо пароль
    // компрометовано, зловмисник із чужим refresh token теж має бути вигнаний)
    await this.revokeAllSessions(stored.userId);
  }

  async verifyEmail(rawToken: string) {
    const tokenHash = createHash("sha256").update(rawToken).digest("hex");
    const stored = await prisma.emailVerificationToken.findUnique({ where: { tokenHash } });

    if (!stored || stored.usedAt || stored.expiresAt < new Date()) {
      throw new BadRequestException("Посилання недійсне або застаріло");
    }

    await prisma.user.update({
      where: { id: stored.userId },
      data: { emailVerifiedAt: new Date() },
    });

    await prisma.emailVerificationToken.update({
      where: { id: stored.id },
      data: { usedAt: new Date() },
    });
  }

  async resendVerificationEmail(userId: string, requestOrigin?: string) {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new BadRequestException("Користувача не знайдено");
    if (user.emailVerifiedAt) return; // уже подтверждён — тихо ничего не делаем

    const verifyUrl = await this.createVerificationLink(user.id, requestOrigin);
    await this.mailService.sendVerificationEmail(user.email, verifyUrl);
  }

  private async revokeAllSessions(userId: string) {
    await prisma.refreshToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }
}
