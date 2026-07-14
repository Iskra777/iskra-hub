import { Controller, Get, Param, Post, Query } from "@nestjs/common";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { Public } from "../../common/decorators/public.decorator";
import { FollowsService } from "./follows.service";

@Controller()
export class FollowsController {
  constructor(private followsService: FollowsService) {}

  @Post("users/:username/follow")
  follow(@CurrentUser("userId") userId: string, @Param("username") username: string) {
    return this.followsService.follow(userId, username);
  }

  @Post("users/:username/unfollow")
  unfollow(@CurrentUser("userId") userId: string, @Param("username") username: string) {
    return this.followsService.unfollow(userId, username);
  }

  @Public()
  @Get("users/:username/followers")
  getFollowers(
    @Param("username") username: string,
    @Query("cursor") cursor?: string,
    @Query("take") take?: string,
  ) {
    return this.followsService.getFollowers(username, cursor, take ? Number(take) : undefined);
  }

  @Public()
  @Get("users/:username/following")
  getFollowing(
    @Param("username") username: string,
    @Query("cursor") cursor?: string,
    @Query("take") take?: string,
  ) {
    return this.followsService.getFollowing(username, cursor, take ? Number(take) : undefined);
  }

  // Список власних друзів (взаємні підписки) — саме для цього немає :username,
  // на відміну від followers/following, це принципово "тільки моє"
  @Get("friends")
  getFriends(
    @CurrentUser("userId") userId: string,
    @Query("cursor") cursor?: string,
    @Query("take") take?: string,
  ) {
    return this.followsService.getFriends(userId, cursor, take ? Number(take) : undefined);
  }

  @Get("feed/following")
  getFollowingFeed(
    @CurrentUser("userId") userId: string,
    @Query("cursor") cursor?: string,
    @Query("take") take?: string,
  ) {
    return this.followsService.getFollowingFeed(userId, {
      cursor,
      take: take ? Number(take) : undefined,
    });
  }
}
