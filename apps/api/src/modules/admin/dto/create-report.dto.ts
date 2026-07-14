import { IsIn, IsOptional, IsString, MaxLength, MinLength } from "class-validator";

const TARGET_TYPES = ["USER", "POST", "COMMENT"] as const;

export class CreateReportDto {
  @IsString()
  reportedUserId: string;

  @IsString()
  @MinLength(3)
  @MaxLength(500)
  reason: string;

  @IsIn(TARGET_TYPES)
  targetType: (typeof TARGET_TYPES)[number];

  @IsOptional()
  @IsString()
  targetId?: string;
}
