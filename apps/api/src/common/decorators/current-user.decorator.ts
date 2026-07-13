import { createParamDecorator, ExecutionContext } from "@nestjs/common";

// Использование в контроллерах: @CurrentUser() user
export const CurrentUser = createParamDecorator(
  (data: string | undefined, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest();
    return data ? request.user?.[data] : request.user;
  },
);
