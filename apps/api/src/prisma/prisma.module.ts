import { Global, Module } from '@nestjs/common';
import { prisma } from '@satija/db';

/**
 * Prisma is shared across modules. The singleton from `@satija/db` is
 * provided directly so we never create duplicate connection pools.
 */
export const PRISMA_CLIENT = Symbol('PRISMA_CLIENT');

@Global()
@Module({
  providers: [
    {
      provide: PRISMA_CLIENT,
      useValue: prisma,
    },
  ],
  exports: [PRISMA_CLIENT],
})
export class PrismaModule {}
