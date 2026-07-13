import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from "@nestjs/common";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { Public } from "../../common/decorators/public.decorator";
import { CommentsService } from "./comments.service";
import { CreateCommentDto } from "./dto/create-comment.dto";

@Controller()
export class CommentsController {
  constructor(private commentsService: CommentsService) {}

  @Post("posts/:postId/comments")
  create(
    @CurrentUser("userId") userId: string,
    @Param("postId") postId: string,
    @Body() dto: CreateCommentDto,
  ) {
    return this.commentsService.create(userId, postId, dto);
  }

  @Public()
  @Get("posts/:postId/comments")
  getForPost(
    @Param("postId") postId: string,
    @Query("cursor") cursor?: string,
    @Query("take") take?: string,
  ) {
    return this.commentsService.getForPost(postId, cursor, take ? Number(take) : undefined);
  }

  @Patch("comments/:id")
  update(
    @CurrentUser("userId") userId: string,
    @Param("id") id: string,
    @Body("content") content: string,
  ) {
    return this.commentsService.update(userId, id, content);
  }

  @Delete("comments/:id")
  remove(@CurrentUser("userId") userId: string, @Param("id") id: string) {
    return this.commentsService.remove(userId, id);
  }
}
