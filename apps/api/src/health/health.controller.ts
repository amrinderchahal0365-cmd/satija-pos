import { Controller, Get, Inject } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { PrismaClient } from '@satija/db';

import { Public } from '../common/decorators/public.decorator';
import { PRISMA_CLIENT } from '../prisma/prisma.module';

@ApiTags('health')
@Controller('health')
export class HealthController {
  constructor(@Inject(PRISMA_CLIENT) private readonly prisma: PrismaClient) {}

  /** Liveness — process is up. Used by container orchestrator. */
  @Public()
  @Get()
  liveness(): { status: 'ok'; uptimeSeconds: number; timestamp: string } {
    return {
      status: 'ok',
      uptimeSeconds: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
    };
  }

  /** Readiness — process is up AND can reach Postgres. Used by load balancers. */
  @Public()
  @Get('ready')
  async readiness(): Promise<{ status: 'ready' | 'degraded'; postgres: 'ok' | 'fail'; latencyMs: number }> {
    const startedAt = Date.now();
    let postgres: 'ok' | 'fail' = 'fail';
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      postgres = 'ok';
    } catch {
      postgres = 'fail';
    }
    return {
      status: postgres === 'ok' ? 'ready' : 'degraded',
      postgres,
      latencyMs: Date.now() - startedAt,
    };
  }
}
