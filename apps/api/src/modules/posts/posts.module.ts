import { Module } from "@nestjs/common";
import { PostsController } from "./posts.controller";
import { PostsService } from "./posts.service";
import { PollsController } from "./polls.controller";
import { PollsService } from "./polls.service";
import { UploadsModule } from "../uploads/uploads.module";
import { AchievementsModule } from "../achievements/achievements.module";

@Module({
  imports: [UploadsModule, AchievementsModule],
  controllers: [PostsController, PollsController],
  providers: [PostsService, PollsService],
})
export class PostsModule {}
