import {
  Body,
  Controller,
  Post,
  Req,
  Res,
  UseGuards,
  Get,
} from "@nestjs/common";
import { AuthGuard } from "@nestjs/passport";
import { Throttle } from "@nestjs/throttler";
import type { Request, Response } from "express";
import { AuthService } from "./auth.service";
import { RegisterDto } from "./dto/register.dto";
import { ForgotPasswordDto } from "./dto/forgot-password.dto";
import { ResetPasswordDto } from "./dto/reset-password.dto";
import { VerifyEmailDto } from "./dto/verify-email.dto";
import { Public } from "../../common/decorators/public.decorator";
import { CurrentUser } from "../../common/decorators/current-user.decorator";

const REFRESH_COOKIE_NAME = "iskra_refresh_token";
const COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/auth",
  maxAge: 30 * 24 * 60 * 60 * 1000,
};

@Controller("auth")
export class AuthController {
  constructor(private authService: AuthService) {}

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post("register")
  async register(
    @Body() dto: RegisterDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { accessToken, refreshToken, userId } = await this.authService.register(dto, req.headers.origin);
    res.cookie(REFRESH_COOKIE_NAME, refreshToken, COOKIE_OPTIONS);
    return { accessToken, userId };
  }

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @UseGuards(AuthGuard("local"))
  @Post("login")
  async login(@Req() req: any, @Res({ passthrough: true }) res: Response) {
    const { accessToken, refreshToken, userId } = await this.authService.login(
      req.user.id,
      req.user.email,
      req.user.role,
    );
    res.cookie(REFRESH_COOKIE_NAME, refreshToken, COOKIE_OPTIONS);
    return { accessToken, userId };
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post("refresh")
  async refresh(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const oldToken = req.cookies?.[REFRESH_COOKIE_NAME];
    const { accessToken, refreshToken, userId } = await this.authService.refresh(oldToken);
    res.cookie(REFRESH_COOKIE_NAME, refreshToken, COOKIE_OPTIONS);
    return { accessToken, userId };
  }

  @Public()
  @Post("logout")
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const token = req.cookies?.[REFRESH_COOKIE_NAME];
    if (token) await this.authService.logout(token);
    res.clearCookie(REFRESH_COOKIE_NAME, { path: "/auth" });
    return { success: true };
  }

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post("forgot-password")
  async forgotPassword(@Body() dto: ForgotPasswordDto, @Req() req: Request) {
    await this.authService.requestPasswordReset(dto.email, req.headers.origin);
    // Один и тот же ответ независимо от того, найден ли email — защита от user enumeration
    return { success: true };
  }

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post("reset-password")
  async resetPassword(@Body() dto: ResetPasswordDto) {
    await this.authService.resetPassword(dto.token, dto.newPassword);
    return { success: true };
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post("verify-email")
  async verifyEmail(@Body() dto: VerifyEmailDto) {
    await this.authService.verifyEmail(dto.token);
    return { success: true };
  }

  // Не @Public() — надіслати новий лист може тільки залогінений власник акаунта,
  // тому тут не потрібен захист від user enumeration, як у forgot-password
  @Throttle({ default: { limit: 3, ttl: 60_000 } })
  @Post("resend-verification")
  async resendVerification(@CurrentUser("userId") userId: string, @Req() req: Request) {
    await this.authService.resendVerificationEmail(userId, req.headers.origin);
    return { success: true };
  }

  // ==== OAuth: Google ====
  @Public()
  @Get("google")
  @UseGuards(AuthGuard("google"))
  async googleAuth() {
    // Passport редиректит на Google, тело не нужно
  }

  @Public()
  @Get("google/callback")
  @UseGuards(AuthGuard("google"))
  async googleCallback(@Req() req: any, @Res() res: Response) {
    const { accessToken, refreshToken } = await this.authService.validateOAuthUser(req.user);
    res.cookie(REFRESH_COOKIE_NAME, refreshToken, COOKIE_OPTIONS);
    res.redirect(`${process.env.CLIENT_URL}/auth/callback#token=${accessToken}`);
  }

  // ==== OAuth: GitHub ====
  @Public()
  @Get("github")
  @UseGuards(AuthGuard("github"))
  async githubAuth() {}

  @Public()
  @Get("github/callback")
  @UseGuards(AuthGuard("github"))
  async githubCallback(@Req() req: any, @Res() res: Response) {
    const { accessToken, refreshToken } = await this.authService.validateOAuthUser(req.user);
    res.cookie(REFRESH_COOKIE_NAME, refreshToken, COOKIE_OPTIONS);
    res.redirect(`${process.env.CLIENT_URL}/auth/callback#token=${accessToken}`);
  }
}
