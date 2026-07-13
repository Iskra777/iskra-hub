import { Body, Controller, Get, Param, Post, UseGuards } from "@nestjs/common";
import { ReactionType } from "@iskra-hub/database";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { Public } from "../../common/decorators/public.decorator";
import { OptionalJwtAuthGuard } from "../../common/guards/optional-jwt-auth.guard";
import { ReactionsService } from "./reactions.service";

@Controller("posts/:postId/reactions")
export class ReactionsController {
  constructor(private reactionsService: ReactionsService) {}

  @Post()
  toggle(
    @CurrentUser("userId") userId: string,
    @Param("postId") postId: string,
    @Body("type") type: ReactionType,
  ) {
    return this.reactionsService.toggle(userId, postId, type);
  }

  @Public()
  @UseGuards(OptionalJwtAuthGuard)
  @Get()
  getSummary(@Param("postId") postId: string, @CurrentUser("userId") viewerId?: string) {
    return this.reactionsService.getSummary(postId, viewerId);
  }
}
