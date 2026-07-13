import { SetMetadata } from "@nestjs/common";

// Маркер для эндпоинтов, которые не требуют авторизации
// (регистрация, логин и т.д.) — глобальный JwtAuthGuard будет их пропускать
export const IS_PUBLIC_KEY = "isPublic";
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
