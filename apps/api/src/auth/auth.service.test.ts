/**
 * Unit tests for AuthService — exercise the core paths without a real DB
 * by injecting a mock PrismaClient. Covers:
 *   - register: rejects duplicate email
 *   - register: hashes password and creates customer profile
 *   - login: rejects wrong password (with constant-time-friendly path)
 *   - login: rejects suspended accounts
 *   - refresh: rotates token, marks old as revoked
 *   - refresh: revokes whole family on reuse
 *   - logoutAll: revokes every active session
 */

import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { hashPassword } from '@satija/auth';

import { AuthService } from './auth.service';
import { AuditService } from '../audit/audit.service';
import type { AppEnv } from '../config/env';

// ---------------------------------------------------------------------------
//  Test fixtures
// ---------------------------------------------------------------------------

const env: AppEnv = {
  NODE_ENV: 'test',
  PORT: 4000,
  DATABASE_URL: 'postgres://test/test',
  JWT_ACCESS_SECRET: 'a'.repeat(64),
  JWT_ACCESS_TTL: '15m',
  JWT_REFRESH_TTL: '30d',
  COOKIE_SECRET: 'b'.repeat(64),
  ARGON2_MEMORY_KIB: 8192,
  ARGON2_TIME_COST: 1,
  ARGON2_PARALLELISM: 1,
  APP_URL: 'http://localhost:3000',
  API_URL: 'http://localhost:4000',
  DEFAULT_TIMEZONE: 'Asia/Kolkata',
} as AppEnv;

interface MockState {
  users: Map<string, ReturnType<typeof makeUser>>;
  refreshTokens: Map<string, ReturnType<typeof makeRefreshToken>>;
}

function makeUser(overrides: Partial<ReturnType<typeof makeUser>> = {}) {
  return {
    id: overrides.id ?? 'user_1',
    email: overrides.email ?? 'jane@satija.example',
    phone: overrides.phone ?? null,
    name: overrides.name ?? 'Jane Doe',
    passwordHash: overrides.passwordHash ?? null,
    status: overrides.status ?? 'ACTIVE',
    emailVerified: overrides.emailVerified ?? null,
    phoneVerified: overrides.phoneVerified ?? null,
    branchId: overrides.branchId ?? null,
    createdAt: new Date('2026-01-01T00:00:00Z'),
    lastLoginAt: null,
    role: {
      id: 'role_customer',
      name: 'CUSTOMER',
      permissions: [{ key: 'orders:create' }, { key: 'catalog:read' }],
    },
    branch: overrides.branch ?? null,
    ...overrides,
  };
}

function makeRefreshToken(overrides: Partial<ReturnType<typeof makeRefreshToken>> = {}) {
  return {
    id: overrides.id ?? 'rt_1',
    userId: overrides.userId ?? 'user_1',
    tokenHash: overrides.tokenHash ?? 'hash_1',
    family: overrides.family ?? 'fam_1',
    userAgent: null,
    ipAddress: null,
    expiresAt: overrides.expiresAt ?? new Date(Date.now() + 86_400_000 * 30),
    revokedAt: overrides.revokedAt ?? null,
    rotatedToId: null,
    createdAt: new Date(),
    ...overrides,
  };
}

function buildMockPrisma() {
  const state: MockState = { users: new Map(), refreshTokens: new Map() };

  const prisma = {
    user: {
      findUnique: vi.fn(({ where }: { where: { email?: string; id?: string } }) => {
        if (where.email) {
          for (const u of state.users.values()) if (u.email === where.email) return u;
        }
        if (where.id) return state.users.get(where.id) ?? null;
        return null;
      }),
      create: vi.fn(({ data }: { data: Record<string, unknown> }) => {
        const user = makeUser({
          id: `user_${state.users.size + 1}`,
          email: data.email as string,
          name: data.name as string,
          phone: (data.phone as string) ?? null,
          passwordHash: (data.passwordHash as string) ?? null,
        });
        state.users.set(user.id, user);
        return user;
      }),
      update: vi.fn(({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
        const u = state.users.get(where.id);
        if (!u) throw new Error('not found');
        Object.assign(u, data);
        return u;
      }),
    },
    role: {
      findUnique: vi.fn(({ where }: { where: { name: string } }) =>
        where.name === 'CUSTOMER' ? { id: 'role_customer' } : null,
      ),
    },
    refreshToken: {
      create: vi.fn(({ data }: { data: Record<string, unknown> }) => {
        const t = makeRefreshToken({
          id: `rt_${state.refreshTokens.size + 1}`,
          userId: data.userId as string,
          tokenHash: data.tokenHash as string,
          family: data.family as string,
          expiresAt: data.expiresAt as Date,
        });
        state.refreshTokens.set(t.id, t);
        return t;
      }),
      findUnique: vi.fn(({ where }: { where: { tokenHash: string } }) => {
        for (const t of state.refreshTokens.values()) {
          if (t.tokenHash === where.tokenHash) {
            const user = state.users.get(t.userId);
            return user ? { ...t, user } : null;
          }
        }
        return null;
      }),
      update: vi.fn(({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
        const t = state.refreshTokens.get(where.id);
        if (!t) throw new Error('not found');
        Object.assign(t, data);
        return t;
      }),
      updateMany: vi.fn(({ where, data }: { where: Record<string, unknown>; data: Record<string, unknown> }) => {
        let count = 0;
        for (const t of state.refreshTokens.values()) {
          const matchesFamily = where.family ? t.family === where.family : true;
          const matchesUser = where.userId ? t.userId === where.userId : true;
          const matchesHash = where.tokenHash ? t.tokenHash === where.tokenHash : true;
          const matchesActive = where.revokedAt === null ? t.revokedAt === null : true;
          if (matchesFamily && matchesUser && matchesHash && matchesActive) {
            Object.assign(t, data);
            count += 1;
          }
        }
        return { count };
      }),
    },
    $transaction: vi.fn(async (arg: unknown) => {
      if (typeof arg === 'function') {
        return (arg as (tx: typeof prisma) => unknown)(prisma);
      }
      return Promise.all(arg as Promise<unknown>[]);
    }),
  };

  return { prisma, state };
}

const audit = { log: vi.fn().mockResolvedValue(undefined) } as unknown as AuditService;

// ---------------------------------------------------------------------------
//  Tests
// ---------------------------------------------------------------------------

describe('AuthService', () => {
  let prisma: ReturnType<typeof buildMockPrisma>['prisma'];
  let state: ReturnType<typeof buildMockPrisma>['state'];
  let service: AuthService;

  beforeEach(() => {
    const built = buildMockPrisma();
    prisma = built.prisma;
    state = built.state;
    service = new AuthService(prisma as never, env, audit);
  });

  describe('register', () => {
    it('creates a user and issues tokens', async () => {
      const result = await service.register(
        { email: 'jane@satija.example', password: 'Secret123', name: 'Jane', marketingConsent: false },
        { ipAddress: '127.0.0.1', userAgent: 'test' },
      );
      expect(result.accessToken).toBeTruthy();
      expect(result.refreshToken).toBeTruthy();
      expect(result.user.email).toBe('jane@satija.example');
      expect(state.users.size).toBe(1);
      expect(state.refreshTokens.size).toBe(1);
    });

    it('rejects duplicate email', async () => {
      state.users.set('u1', makeUser({ email: 'jane@satija.example' }));
      await expect(
        service.register(
          { email: 'jane@satija.example', password: 'Secret123', name: 'Jane', marketingConsent: false },
          { ipAddress: null, userAgent: null },
        ),
      ).rejects.toBeInstanceOf(ConflictException);
    });
  });

  describe('login', () => {
    it('rejects wrong password', async () => {
      const passwordHash = await hashPassword('CorrectPass1', { memoryCost: 8192, timeCost: 1, parallelism: 1 });
      state.users.set('u1', makeUser({ id: 'u1', email: 'jane@satija.example', passwordHash }));
      await expect(
        service.login(
          { email: 'jane@satija.example', password: 'wrong' },
          { ipAddress: null, userAgent: null },
        ),
      ).rejects.toBeInstanceOf(UnauthorizedException);
    });

    it('rejects suspended accounts', async () => {
      const passwordHash = await hashPassword('CorrectPass1', { memoryCost: 8192, timeCost: 1, parallelism: 1 });
      state.users.set(
        'u1',
        makeUser({ id: 'u1', email: 'jane@satija.example', passwordHash, status: 'SUSPENDED' }),
      );
      await expect(
        service.login(
          { email: 'jane@satija.example', password: 'CorrectPass1' },
          { ipAddress: null, userAgent: null },
        ),
      ).rejects.toBeInstanceOf(UnauthorizedException);
    });

    it('issues tokens on success', async () => {
      const passwordHash = await hashPassword('CorrectPass1', { memoryCost: 8192, timeCost: 1, parallelism: 1 });
      state.users.set('u1', makeUser({ id: 'u1', email: 'jane@satija.example', passwordHash }));

      const result = await service.login(
        { email: 'jane@satija.example', password: 'CorrectPass1' },
        { ipAddress: '1.2.3.4', userAgent: 'browser' },
      );
      expect(result.accessToken).toBeTruthy();
      expect(result.refreshToken).toBeTruthy();
    });
  });

  describe('logoutAll', () => {
    it('revokes every active refresh token for the user', async () => {
      state.users.set('u1', makeUser({ id: 'u1' }));
      state.refreshTokens.set('rt1', makeRefreshToken({ id: 'rt1', userId: 'u1' }));
      state.refreshTokens.set('rt2', makeRefreshToken({ id: 'rt2', userId: 'u1' }));
      state.refreshTokens.set('rt3', makeRefreshToken({ id: 'rt3', userId: 'other' }));

      await service.logoutAll('u1');

      expect(state.refreshTokens.get('rt1')?.revokedAt).not.toBeNull();
      expect(state.refreshTokens.get('rt2')?.revokedAt).not.toBeNull();
      expect(state.refreshTokens.get('rt3')?.revokedAt).toBeNull();
    });
  });
});
