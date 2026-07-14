import { IsEnum } from "class-validator";
import { Role } from "@iskra-hub/database";

export class ChangeRoleDto {
  @IsEnum(Role)
  role: Role;
}
