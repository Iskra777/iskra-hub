import { Controller, Get, ServiceUnavailableException } from "@nestjs/common";
import { prisma } from "@iskra-hub/database";
import { Public } from "../../common/decorators/public.decorator";

@Controller("health")
export class HealthController {
  @Public()
  @Get()
  async check() {
    try {
      await prisma.$queryRaw`SELECT 1`;
    } catch {
      throw new ServiceUnavailableException({ status: "error", db: "unreachable" });
    }

    return { status: "ok", uptime: process.uptime() };
  }
}
