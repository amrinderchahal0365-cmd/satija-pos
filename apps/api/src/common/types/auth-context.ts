import type { JwtPayload } from '@satija/auth';

/** Attached by JwtAuthGuard onto the Fastify request. */
export interface AuthenticatedRequest {
  user: JwtPayload;
  ip?: string;
  headers: Record<string, string | string[] | undefined>;
}
