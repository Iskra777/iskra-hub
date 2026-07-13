import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { Public } from "../../common/decorators/public.decorator";
import { OptionalJwtAuthGuard } from "../../common/guards/optional-jwt-auth.guard";
import { PostsService } from "./posts.service";
import { CreatePostDto } from "./dto/create-post.dto";
import { UpdatePostDto } from "./dto/update-post.dto";

@Controller("posts")
export class PostsController {
  constructor(private postsService: PostsService) {}

  @Post()
  create(@CurrentUser("userId") userId: string, @Body() dto: CreatePostDto) {
    return this.postsService.create(userId, dto);
  }

  @Post("upload-image")
  @UseInterceptors(FileInterceptor("file", { limits: { fileSize: 8 * 1024 * 1024 } }))
  uploadImage(@UploadedFile() file: Express.Multer.File) {
    return this.postsService.uploadImage(file);
  }

  @Public()
  @UseGuards(OptionalJwtAuthGuard)
  @Get("feed")
  getFeed(
    @Query("cursor") cursor?: string,
    @Query("take") take?: string,
    @Query("topic") topic?: string,
    @CurrentUser("userId") viewerId?: string,
  ) {
    return this.postsService.findFeed({
      cursor,
      take: take ? Number(take) : undefined,
      topicSlug: topic,
      viewerId,
    });
  }

  @Public()
  @UseGuards(OptionalJwtAuthGuard)
  @Get("user/:authorId")
  getByAuthor(
    @Param("authorId") authorId: string,
    @CurrentUser("userId") viewerId?: string,
  ) {
    return this.postsService.findByAuthor(authorId, viewerId === authorId, viewerId);
  }

  @Public()
  @UseGuards(OptionalJwtAuthGuard)
  @Get(":id")
  getOne(@Param("id") id: string, @CurrentUser("userId") viewerId?: string) {
    return this.postsService.findOne(id, viewerId);
  }

  @Patch(":id")
  update(
    @CurrentUser("userId") userId: string,
    @Param("id") id: string,
    @Body() dto: UpdatePostDto,
  ) {
    return this.postsService.update(userId, id, dto);
  }

  @Patch(":id/pin")
  togglePin(@CurrentUser("userId") userId: string, @Param("id") id: string) {
    return this.postsService.togglePin(userId, id);
  }

  @Delete(":id")
  remove(@CurrentUser("userId") userId: string, @Param("id") id: string) {
    return this.postsService.remove(userId, id);
  }
}
