import { IsString, Matches, MaxLength, MinLength } from "class-validator";

export class ResetPasswordDto {
  @IsString()
  token: string;

  @IsString()
  @MinLength(8, { message: "Пароль должен быть минимум 8 символов" })
  @Matches(/((?=.*\d)|(?=.*\W+))(?![.\n])(?=.*[A-Z])(?=.*[a-z]).*$/, {
    message: "Пароль должен содержать заглавную букву и цифру или спецсимвол",
  })
  @MaxLength(200)
  newPassword: string;
}
