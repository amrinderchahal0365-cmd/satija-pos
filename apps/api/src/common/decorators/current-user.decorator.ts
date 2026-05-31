import { ExecutionContext, createParamDecorator } from '@nestjs/common';
import type { JwtPayload } from '@satija/auth';

/**
 * Pulls the authenticated user (JwtPayload) injected by JwtAuthGuard.
 *
 * Returns `null` on @Public routes — callers that opt into a nullable
 * `JwtPayload | null` parameter are explicitly handling guest traffic
 * (e.g. guest checkout). Authenticated routes annotate the parameter
 * as `JwtPayload` and never see null at runtime because JwtAuthGuard
 * has already populated `req.user`.
 */
export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): JwtPayload | null => {
    const req = ctx.switchToHttp().getRequest<{ user?: JwtPayload }>();
    return req.user ?? null;
  },
);
