import { Controller, Get, Param } from "@nestjs/common";
import { Public } from "../../common/decorators/public.decorator";
import { TopicsService } from "./topics.service";

@Controller("topics")
export class TopicsController {
  constructor(private topicsService: TopicsService) {}

  @Public()
  @Get()
  findAll() {
    return this.topicsService.findAll();
  }

  @Public()
  @Get(":slug")
  findBySlug(@Param("slug") slug: string) {
    return this.topicsService.findBySlug(slug);
  }
}
