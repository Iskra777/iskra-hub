import { Body, Controller, Post } from "@nestjs/common";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { prisma } from "@iskra-hub/database";

@Controller("reports")
export class ReportsController {
  @Post()
  async create(
    @CurrentUser("userId") reporterId: string,
    @Body() body: { reportedUserId: string; reason: string; targetType: string; targetId?: string },
  ) {
    return prisma.report.create({
      data: {
        reporterId,
        reportedUserId: body.reportedUserId,
        reason: body.reason,
        targetType: body.targetType,
        targetId: body.targetId,
      },
    });
  }
}
