import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { prisma, Role } from "@iskra-hub/database";
import { ROLES_KEY } from "../decorators/roles.decorator";

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredRoles = this.reflector.getAllAndOverride<Role[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!requiredRoles || requiredRoles.length === 0) return true;

    const request = context.switchToHttp().getRequest();
    const userId = request.user?.userId;
    if (!userId) throw new ForbiddenException("Недостаточно прав");

    // Читаем роль из БД, а не из JWT-payload — не доверяем токену для
    // критичных проверок, роль могла быть отозвана уже после его выдачи
    const user = await prisma.user.findUnique({ where: { id: userId }, select: { role: true } });
    if (!user || !requiredRoles.includes(user.role)) {
      throw new ForbiddenException("Недостаточно прав");
    }

    return true;
  }
}
