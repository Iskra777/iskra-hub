import { Body, Controller, Post } from "@nestjs/common";
import { Throttle } from "@nestjs/throttler";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { prisma } from "@iskra-hub/database";
import { CreateReportDto } from "./dto/create-report.dto";

@Controller("reports")
export class ReportsController {
  // ThrottlerGuard тепер глобальний (APP_GUARD в AuthModule) — тут лише переозначуємо
  // ліміт жорсткіше за дефолтний, щоб не можна було заспамити чергу скарг
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post()
  async create(@CurrentUser("userId") reporterId: string, @Body() dto: CreateReportDto) {
    return prisma.report.create({
      data: {
        reporterId,
        reportedUserId: dto.reportedUserId,
        reason: dto.reason,
        targetType: dto.targetType,
        targetId: dto.targetId,
      },
    });
  }
}
