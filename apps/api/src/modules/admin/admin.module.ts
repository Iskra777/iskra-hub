import { Module } from "@nestjs/common";
import { AdminController } from "./admin.controller";
import { ReportsController } from "./reports.controller";
import { AdminService } from "./admin.service";
import { AdminUsersService } from "./admin-users.service";
import { AuthModule } from "../auth/auth.module";

@Module({
  imports: [AuthModule],
  controllers: [AdminController, ReportsController],
  providers: [AdminService, AdminUsersService],
})
export class AdminModule {}
