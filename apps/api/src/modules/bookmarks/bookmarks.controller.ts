import { Controller, Get, Param, Post, Query } from "@nestjs/common";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { BookmarksService } from "./bookmarks.service";

@Controller()
export class BookmarksController {
  constructor(private bookmarksService: BookmarksService) {}

  @Post("posts/:postId/bookmark")
  toggle(@CurrentUser("userId") userId: string, @Param("postId") postId: string) {
    return this.bookmarksService.toggle(userId, postId);
  }

  @Get("bookmarks")
  getMy(
    @CurrentUser("userId") userId: string,
    @Query("cursor") cursor?: string,
    @Query("take") take?: string,
  ) {
    return this.bookmarksService.getMyBookmarks(userId, cursor, take ? Number(take) : undefined);
  }
}
