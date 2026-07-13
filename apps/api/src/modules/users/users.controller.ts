import {
  Body,
  Controller,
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
import { UsersService } from "./users.service";
import { UpdateProfileDto } from "./dto/update-profile.dto";

@Controller("users")
export class UsersController {
  constructor(private usersService: UsersService) {}

  @Public()
  @Get("search")
  search(@Query("q") query: string) {
    return this.usersService.search(query ?? "");
  }

  // Важно: этот роут должен идти РАНЬШЕ ":username", иначе Nest
  // будет матчить "/users/me" как username: "me"
  @Get("me")
  getMe(@CurrentUser("userId") userId: string) {
    return this.usersService.getById(userId);
  }

  @Public()
  @UseGuards(OptionalJwtAuthGuard)
  @Get(":username")
  getProfile(@Param("username") username: string, @CurrentUser("userId") viewerId?: string) {
    return this.usersService.getByUsername(username, viewerId);
  }

  @Patch("me")
  updateProfile(@CurrentUser("userId") userId: string, @Body() dto: UpdateProfileDto) {
    return this.usersService.updateProfile(userId, dto);
  }

  @Post("me/avatar")
  @UseInterceptors(FileInterceptor("file", { limits: { fileSize: 5 * 1024 * 1024 } }))
  updateAvatar(@CurrentUser("userId") userId: string, @UploadedFile() file: Express.Multer.File) {
    return this.usersService.updateAvatar(userId, file);
  }

  @Post("me/banner")
  @UseInterceptors(FileInterceptor("file", { limits: { fileSize: 5 * 1024 * 1024 } }))
  updateBanner(@CurrentUser("userId") userId: string, @UploadedFile() file: Express.Multer.File) {
    return this.usersService.updateBanner(userId, file);
  }
}
