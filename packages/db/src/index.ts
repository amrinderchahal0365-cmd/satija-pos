/**
 * @satija/db — single source of truth for the Prisma client and shared
 * database types. Apps import the typed client from here so connection
 * pooling, logging, and instrumentation are configured in one place.
 */

export { prisma, PrismaClient, type Prisma } from './client';
export * from './types';
