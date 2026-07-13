import { ExecutionContext, Injectable } from "@nestjs/common";
import { AuthGuard } from "@nestjs/passport";

@Injectable()
export class OptionalJwtAuthGuard extends AuthGuard("jwt") {
  // Переопределяем handleRequest: обычно тут кидается UnauthorizedException,
  // если валидация не удалась — здесь просто возвращаем null вместо user
  handleRequest(err: any, user: any) {
    return user || null;
  }

  // Всегда разрешаем запрос, даже без валидного токена
  canActivate(context: ExecutionContext) {
    return super.canActivate(context) as Promise<boolean> | boolean;
  }
}
