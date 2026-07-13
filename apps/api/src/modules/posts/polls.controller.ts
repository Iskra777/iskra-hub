import { Controller, Get, Param, Post, Body, UseGuards } from "@nestjs/common";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { Public } from "../../common/decorators/public.decorator";
import { OptionalJwtAuthGuard } from "../../common/guards/optional-jwt-auth.guard";
import { PollsService } from "./polls.service";

@Controller("polls")
export class PollsController {
  constructor(private pollsService: PollsService) {}

  @Post(":pollId/vote")
  vote(
    @CurrentUser("userId") userId: string,
    @Param("pollId") pollId: string,
    @Body("optionId") optionId: string,
  ) {
    return this.pollsService.vote(userId, pollId, optionId);
  }

  @Public()
  @UseGuards(OptionalJwtAuthGuard)
  @Get(":pollId/results")
  getResults(@Param("pollId") pollId: string, @CurrentUser("userId") viewerId?: string) {
    return this.pollsService.getResults(pollId, viewerId);
  }
}
