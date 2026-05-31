import { CanActivate, ExecutionContext, Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { verifyAccessToken, type JwtPayload } from '@satija/auth';
import type { FastifyRequest } from 'fastify';

import { APP_CONFIG } from '../../config/config.module';
import type { AppEnv } from '../../config/env';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @Inject(APP_CONFIG) private readonly config: AppEnv,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const req = context.switchToHttp().getRequest<FastifyRequest>();
    const token = this.extractToken(req);
    if (!token) throw new UnauthorizedException('Missing access token');

    let payload: JwtPayload;
    try {
      payload = verifyAccessToken(token, {
        secret: this.config.JWT_ACCESS_SECRET,
        ttl: this.config.JWT_ACCESS_TTL,
      });
    } catch {
      throw new UnauthorizedException('Invalid or expired access token');
    }

    (req as FastifyRequest & { user: JwtPayload }).user = payload;
    return true;
  }

  private extractToken(req: FastifyRequest): string | null {
    const header = req.headers.authorization;
    if (!header || typeof header !== 'string') return null;
    const [scheme, value] = header.split(' ');
    if (scheme?.toLowerCase() !== 'bearer' || !value) return null;
    return value.trim();
  }
}
