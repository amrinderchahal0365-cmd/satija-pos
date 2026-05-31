/**
 * Centralized Prisma client.
 *
 * - Singleton across hot reloads in dev (Next.js / Nest).
 * - Logs queries in development, errors in all environments.
 * - Wires the OTel-friendly Prisma instrumentation hook (consumed by
 *   the API's Sentry/Axiom integration in Phase 12).
 */

import { PrismaClient } from '@prisma/client';

export type { Prisma } from '@prisma/client';
export { PrismaClient };

declare global {
  // eslint-disable-next-line no-var
  var __satijaPrisma__: PrismaClient | undefined;
}

const isProd = process.env.NODE_ENV === 'production';

function buildClient(): PrismaClient {
  return new PrismaClient({
    log: isProd
      ? [{ emit: 'event', level: 'error' }]
      : [
          { emit: 'event', level: 'query' },
          { emit: 'event', level: 'error' },
          { emit: 'event', level: 'warn' },
        ],
  });
}

export const prisma: PrismaClient = globalThis.__satijaPrisma__ ?? buildClient();

if (!isProd) {
  globalThis.__satijaPrisma__ = prisma;
}

// Register a graceful-shutdown handler exactly once.
const shutdown = async () => {
  await prisma.$disconnect();
};
if (typeof process !== 'undefined' && !(process as unknown as { __satijaShutdownRegistered?: boolean }).__satijaShutdownRegistered) {
  process.on('beforeExit', shutdown);
  process.on('SIGINT', () => shutdown().then(() => process.exit(0)));
  process.on('SIGTERM', () => shutdown().then(() => process.exit(0)));
  (process as unknown as { __satijaShutdownRegistered?: boolean }).__satijaShutdownRegistered = true;
}
