import { Inject, Injectable, Logger } from '@nestjs/common';
import type { PrismaClient } from '@satija/db';

import { PRISMA_CLIENT } from '../prisma/prisma.module';

export interface AuditEntry {
  userId?: string | null;
  action: string;
  resource: string;
  resourceId?: string | null;
  ipAddress?: string | null;
  userAgent?: string | null;
  before?: unknown;
  after?: unknown;
  metadata?: Record<string, unknown>;
}

/**
 * Persists immutable audit log rows. Calls are fire-and-forget — failures
 * are logged but never block the calling request. Critical actions
 * (refund, role change, password reset) MUST call .log() explicitly.
 */
@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(@Inject(PRISMA_CLIENT) private readonly prisma: PrismaClient) {}

  async log(entry: AuditEntry): Promise<void> {
    try {
      await this.prisma.auditLog.create({
        data: {
          userId: entry.userId ?? null,
          action: entry.action,
          resource: entry.resource,
          resourceId: entry.resourceId ?? null,
          ipAddress: entry.ipAddress ?? null,
          userAgent: entry.userAgent ?? null,
          before: (entry.before ?? null) as never,
          after: (entry.after ?? null) as never,
          metadata: (entry.metadata ?? null) as never,
        },
      });
    } catch (err) {
      this.logger.error(`Failed to write audit entry [${entry.action}]: ${(err as Error).message}`);
    }
  }
}
