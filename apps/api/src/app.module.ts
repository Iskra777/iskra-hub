import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { AuthModule } from "./modules/auth/auth.module";
import { UsersModule } from "./modules/users/users.module";
import { PostsModule } from "./modules/posts/posts.module";
import { FollowsModule } from "./modules/follows/follows.module";
import { RealtimeModule } from "./modules/realtime/realtime.module";
import { MessagesModule } from "./modules/messages/messages.module";
import { NotificationsModule } from "./modules/notifications/notifications.module";
import { LikesModule } from "./modules/likes/likes.module";
import { CommentsModule } from "./modules/comments/comments.module";
import { ReactionsModule } from "./modules/reactions/reactions.module";
import { AchievementsModule } from "./modules/achievements/achievements.module";
import { BookmarksModule } from "./modules/bookmarks/bookmarks.module";
import { AdminModule } from "./modules/admin/admin.module";
import { TopicsModule } from "./modules/topics/topics.module";
import { HealthModule } from "./modules/health/health.module";

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, envFilePath: "../../.env" }),
    AuthModule,
    UsersModule,
    PostsModule,
    FollowsModule,
    RealtimeModule,
    MessagesModule,
    NotificationsModule,
    LikesModule,
    CommentsModule,
    ReactionsModule,
    AchievementsModule,
    BookmarksModule,
    AdminModule,
    TopicsModule,
    HealthModule,
  ],
})
export class AppModule {}
