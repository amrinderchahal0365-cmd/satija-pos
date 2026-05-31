import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { FastifyRequest } from 'fastify';
import type { JwtPayload } from '@satija/auth';

import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import { PERMISSIONS_KEY, ROLES_KEY, type RoleName } from '../decorators/roles.decorator';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const requiredRoles = this.reflector.getAllAndOverride<RoleName[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    const requiredPermissions = this.reflector.getAllAndOverride<string[]>(PERMISSIONS_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    // No constraints = JWT alone is enough
    if (!requiredRoles?.length && !requiredPermissions?.length) return true;

    const req = context.switchToHttp().getRequest<FastifyRequest & { user?: JwtPayload }>();
    const user = req.user;
    if (!user) throw new ForbiddenException('Authentication required');

    if (requiredRoles?.length) {
      const ok = requiredRoles.includes(user.role as RoleName);
      if (!ok) throw new ForbiddenException(`Role ${user.role} is not authorised`);
    }

    if (requiredPermissions?.length) {
      const have = new Set(user.permissions ?? []);
      const missing = requiredPermissions.filter((p) => !have.has(p));
      if (missing.length) {
        throw new ForbiddenException(`Missing permissions: ${missing.join(', ')}`);
      }
    }

    return true;
  }
}
