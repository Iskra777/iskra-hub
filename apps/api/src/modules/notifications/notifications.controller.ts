import { Controller, Get, Param, Patch, Query } from "@nestjs/common";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { NotificationsService } from "./notifications.service";

@Controller("notifications")
export class NotificationsController {
  constructor(private notificationsService: NotificationsService) {}

  @Get()
  getMy(
    @CurrentUser("userId") userId: string,
    @Query("cursor") cursor?: string,
    @Query("take") take?: string,
  ) {
    return this.notificationsService.getMyNotifications(userId, cursor, take ? Number(take) : undefined);
  }

  @Get("unread-count")
  getUnreadCount(@CurrentUser("userId") userId: string) {
    return this.notificationsService.getUnreadCount(userId);
  }

  @Patch(":id/read")
  markAsRead(@CurrentUser("userId") userId: string, @Param("id") id: string) {
    return this.notificationsService.markAsRead(userId, id);
  }

  @Patch("read-all")
  markAllAsRead(@CurrentUser("userId") userId: string) {
    return this.notificationsService.markAllAsRead(userId);
  }
}
