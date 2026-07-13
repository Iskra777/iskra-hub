import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsDateString,
  IsEnum,
  IsOptional,
  IsString,
  IsUrl,
  Matches,
  MaxLength,
  MinLength,
} from "class-validator";
import { Gender } from "@iskra-hub/database";

export class UpdateProfileDto {
  @IsOptional()
  @IsString()
  @MaxLength(50)
  displayName?: string;

  @IsOptional()
  @IsString()
  @MinLength(3)
  @MaxLength(20)
  @Matches(/^[a-zA-Z0-9_]+$/, {
    message: "Username може містити лише латинські літери, цифри та підкреслення",
  })
  username?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  bio?: string;

  @IsOptional()
  @IsString()
  @Matches(/^[A-Z]{2}$/, { message: "Код країни має бути ISO 3166-1 alpha-2 (напр. UA)" })
  country?: string;

  @IsOptional()
  @IsString()
  @MaxLength(85)
  city?: string;

  @IsOptional()
  @IsDateString()
  birthDate?: string;

  @IsOptional()
  @IsBoolean()
  isBirthDateVisible?: boolean;

  @IsOptional()
  @IsEnum(Gender)
  gender?: Gender;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @MaxLength(30, { each: true })
  interests?: string[];

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @MaxLength(30, { each: true })
  skills?: string[];

  @IsOptional()
  @IsUrl()
  @MaxLength(300)
  websiteUrl?: string;

  @IsOptional()
  @IsUrl()
  @MaxLength(300)
  twitterUrl?: string;

  @IsOptional()
  @IsUrl()
  @MaxLength(300)
  githubUrl?: string;

  @IsOptional()
  @IsUrl()
  @MaxLength(300)
  instagramUrl?: string;

  @IsOptional()
  @IsUrl()
  @MaxLength(300)
  youtubeUrl?: string;

  @IsOptional()
  @IsUrl()
  @MaxLength(300)
  linkedinUrl?: string;

  @IsOptional()
  @IsUrl()
  @MaxLength(300)
  facebookUrl?: string;

  @IsOptional()
  @IsUrl()
  @MaxLength(300)
  twitchUrl?: string;
}
