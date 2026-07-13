import { Module } from "@nestjs/common";
import { AchievementsService } from "./achievements.service";
import { NotificationsModule } from "../notifications/notifications.module";

@Module({
  imports: [NotificationsModule],
  providers: [AchievementsService],
  exports: [AchievementsService],
})
export class AchievementsModule {}
