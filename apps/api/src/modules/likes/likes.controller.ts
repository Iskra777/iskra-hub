import { Controller, Get, Param, Post, Query } from "@nestjs/common";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { Public } from "../../common/decorators/public.decorator";
import { LikesService } from "./likes.service";

@Controller("posts/:postId/likes")
export class LikesController {
  constructor(private likesService: LikesService) {}

  @Post()
  toggle(@CurrentUser("userId") userId: string, @Param("postId") postId: string) {
    return this.likesService.toggleLike(userId, postId);
  }

  @Public()
  @Get()
  getLikers(
    @Param("postId") postId: string,
    @Query("cursor") cursor?: string,
    @Query("take") take?: string,
  ) {
    return this.likesService.getLikers(postId, cursor, take ? Number(take) : undefined);
  }
}
