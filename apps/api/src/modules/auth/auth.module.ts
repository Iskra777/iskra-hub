import { Module } from "@nestjs/common";
import { JwtModule } from "@nestjs/jwt";
import { PassportModule } from "@nestjs/passport";
import { APP_GUARD } from "@nestjs/core";
import { ThrottlerGuard, ThrottlerModule } from "@nestjs/throttler";
import { AuthController } from "./auth.controller";
import { AuthService } from "./auth.service";
import { JwtStrategy } from "./strategies/jwt.strategy";
import { LocalStrategy } from "./strategies/local.strategy";
import { GoogleStrategy } from "./strategies/google.strategy";
import { GithubStrategy } from "./strategies/github.strategy";
import { JwtAuthGuard } from "../../common/guards/jwt-auth.guard";
import { MailModule } from "../mail/mail.module";

@Module({
  imports: [
    PassportModule,
    JwtModule.register({}),
    MailModule,
    // Дефолтный бакет: 20 запросов/мин на IP там, где нет своего @Throttle() —
    // теперь применяется глобально (см. APP_GUARD ниже), не только на auth-эндпоинтах
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 20 }]),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    JwtStrategy,
    LocalStrategy,
    GoogleStrategy,
    GithubStrategy,
    // Глобальный guard: ВСЕ эндпоинты защищены по умолчанию,
    // кроме помеченных @Public() — безопаснее, чем защищать вручную каждый роут
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    // Глобальный rate-limit — раньше был только на /auth/*, теперь на всех эндпоинтах
    // (создание постов/комментариев/лайков и т.д. тоже не должно быть без лимита)
    { provide: APP_GUARD, useClass: ThrottlerGuard },
  ],
  exports: [AuthService],
})
export class AuthModule {}
