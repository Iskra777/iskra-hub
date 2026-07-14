import { Body, Controller, Get, Param, Patch, Post, Query, Req, UseGuards } from "@nestjs/common";
import type { Request } from "express";
import { Role } from "@iskra-hub/database";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { Roles } from "../../common/decorators/roles.decorator";
import { RolesGuard } from "../../common/guards/roles.guard";
import { AdminService } from "./admin.service";
import { AdminUsersService } from "./admin-users.service";
import { AuthService } from "../auth/auth.service";
import { ChangeRoleDto } from "./dto/change-role.dto";

// Guard применяется на уровне всего контроллера — каждый эндпоинт здесь
// требует минимум роль MODERATOR, конкретные методы могут требовать ADMIN
@UseGuards(RolesGuard)
@Roles("MODERATOR", "ADMIN")
@Controller("admin")
export class AdminController {
  constructor(
    private adminService: AdminService,
    private adminUsersService: AdminUsersService,
    private authService: AuthService,
  ) {}

  @Get("stats")
  getStats() {
    return this.adminService.getStats();
  }

  @Get("users")
  listUsers(
    @Query("search") search?: string,
    @Query("role") role?: Role,
    @Query("cursor") cursor?: string,
    @Query("take") take?: string,
  ) {
    return this.adminUsersService.list({ search, role, cursor, take: take ? Number(take) : undefined });
  }

  @Post("users/:id/ban")
  async ban(
    @CurrentUser("userId") adminId: string,
    @Param("id") userId: string,
    @Body("reason") reason: string,
  ) {
    const result = await this.adminUsersService.ban(userId, reason);
    await this.adminService.logAction(adminId, "BAN_USER", userId, { reason });
    return result;
  }

  @Post("users/:id/unban")
  async unban(@CurrentUser("userId") adminId: string, @Param("id") userId: string) {
    const result = await this.adminUsersService.unban(userId);
    await this.adminService.logAction(adminId, "UNBAN_USER", userId);
    return result;
  }

  // Тимчасовий обхід, поки в Resend не верифіковано домен: sandbox-відправник шле
  // реальні листи лише на пошту самого адміна, тож для решти користувачів адмін
  // генерує посилання тут і передає його вручну
  @Post("users/:id/generate-reset-link")
  async generateResetLink(
    @CurrentUser("userId") adminId: string,
    @Param("id") userId: string,
    @Req() req: Request,
  ) {
    // Origin запиту адміна — щоб посилання вело саме туди, звідки він зараз заходить
    // (напр. з телефону по LAN IP, а не завжди на localhost)
    const result = await this.authService.adminGeneratePasswordResetLink(userId, req.headers.origin);
    await this.adminService.logAction(adminId, "GENERATE_PASSWORD_RESET_LINK", userId);
    return result;
  }

  // Смену ролей разрешаем только полноценным ADMIN, не модераторам
  @Roles("ADMIN")
  @Patch("users/:id/role")
  async changeRole(
    @CurrentUser("userId") adminId: string,
    @Param("id") userId: string,
    @Body() dto: ChangeRoleDto,
  ) {
    const result = await this.adminUsersService.changeRole(adminId, userId, dto.role);
    await this.adminService.logAction(adminId, "CHANGE_ROLE", userId, { newRole: dto.role });
    return result;
  }

  @Get("reports")
  getReports(@Query("status") status?: "PENDING" | "RESOLVED" | "DISMISSED") {
    return this.adminService.getReports(status);
  }

  @Patch("reports/:id/resolve")
  async resolveReport(
    @CurrentUser("userId") adminId: string,
    @Param("id") reportId: string,
    @Body("status") status: "RESOLVED" | "DISMISSED",
  ) {
    const result = await this.adminService.resolveReport(reportId, status);
    await this.adminService.logAction(adminId, "RESOLVE_REPORT", reportId, { status });
    return result;
  }

  @Get("logs")
  getLogs(@Query("cursor") cursor?: string, @Query("take") take?: string) {
    return this.adminService.getActionLogs(cursor, take ? Number(take) : undefined);
  }
}
