import {
  ConflictException,
  Inject,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import {
  generateRefreshToken,
  generateRefreshTokenFamily,
  hashPassword,
  hashRefreshToken,
  parseTtl,
  signAccessToken,
  ttlToDate,
  verifyPassword,
  verifyPasswordSafe,
} from '@satija/auth';
import type { PrismaClient } from '@satija/db';
import type { AuthResponse, LoginInput, RegisterInput, SetPasswordInput, UserResponse } from '@satija/types';

import { APP_CONFIG } from '../config/config.module';
import type { AppEnv } from '../config/env';
import { AuditService } from '../audit/audit.service';
import { PRISMA_CLIENT } from '../prisma/prisma.module';

interface RequestMeta {
  userAgent?: string | null;
  ipAddress?: string | null;
}

const USER_INCLUDE = {
  role: { include: { permissions: true } },
  branch: true,
} as const;

@Injectable()
export class AuthService {
  constructor(
    @Inject(PRISMA_CLIENT) private readonly prisma: PrismaClient,
    @Inject(APP_CONFIG) private readonly env: AppEnv,
    private readonly audit: AuditService,
  ) {}

  // -------------------------------------------------------------------------
  //  Register
  // -------------------------------------------------------------------------

  async register(input: RegisterInput, meta: RequestMeta): Promise<AuthResponse> {
    const exists = await this.prisma.user.findUnique({
      where: { email: input.email },
      select: { id: true },
    });
    if (exists) throw new ConflictException('Email already registered');

    const role = await this.prisma.role.findUnique({ where: { name: 'CUSTOMER' } });
    if (!role) {
      throw new InternalServerErrorException('CUSTOMER role missing — seed has not run');
    }

    const passwordHash = await hashPassword(input.password, {
      memoryCost: this.env.ARGON2_MEMORY_KIB,
      timeCost: this.env.ARGON2_TIME_COST,
      parallelism: this.env.ARGON2_PARALLELISM,
    });

    const user = await this.prisma.user.create({
      data: {
        email: input.email,
        name: input.name,
        phone: input.phone ?? null,
        passwordHash,
        roleId: role.id,
        customerProfile: {
          create: {
            name: input.name,
            email: input.email,
            phone: input.phone ?? null,
            marketingConsent: input.marketingConsent ?? false,
          },
        },
      },
      include: USER_INCLUDE,
    });

    void this.audit.log({
      userId: user.id,
      action: 'auth.register',
      resource: 'user',
      resourceId: user.id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return this.issueTokenPair(user, meta);
  }

  // -------------------------------------------------------------------------
  //  Login
  // -------------------------------------------------------------------------

  async login(input: LoginInput, meta: RequestMeta): Promise<AuthResponse> {
    const user = await this.prisma.user.findUnique({
      where: { email: input.email },
      include: USER_INCLUDE,
    });

    // Always run a verify (real or dummy) — keeps response time uniform
    // whether or not the email exists, defeating account-enumeration attacks.
    const valid = await verifyPasswordSafe(user?.passwordHash ?? null, input.password);
    if (!user || !valid) {
      throw new UnauthorizedException('Invalid email or password');
    }
    if (user.status !== 'ACTIVE') {
      throw new UnauthorizedException('Account is not active');
    }

    await this.prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    void this.audit.log({
      userId: user.id,
      action: 'auth.login',
      resource: 'user',
      resourceId: user.id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return this.issueTokenPair(user, meta);
  }

  // -------------------------------------------------------------------------
  //  Refresh — rotation with reuse detection
  // -------------------------------------------------------------------------

  async refresh(rawRefreshToken: string, meta: RequestMeta): Promise<AuthResponse> {
    if (!rawRefreshToken) throw new UnauthorizedException('Missing refresh token');

    const tokenHash = hashRefreshToken(rawRefreshToken);
    const stored = await this.prisma.refreshToken.findUnique({
      where: { tokenHash },
      include: { user: { include: USER_INCLUDE } },
    });

    if (!stored) throw new UnauthorizedException('Invalid refresh token');

    // Reuse detection: a presented-but-already-revoked token means a stolen
    // copy is in circulation. Revoke every active sibling in the family.
    if (stored.revokedAt) {
      await this.prisma.refreshToken.updateMany({
        where: { family: stored.family, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      void this.audit.log({
        userId: stored.userId,
        action: 'auth.refresh.reuse_detected',
        resource: 'refreshToken',
        resourceId: stored.id,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      });
      throw new UnauthorizedException('Refresh token reuse detected — session revoked');
    }

    if (stored.expiresAt < new Date()) {
      throw new UnauthorizedException('Refresh token expired');
    }
    if (stored.user.status !== 'ACTIVE') {
      throw new UnauthorizedException('Account is not active');
    }

    // Rotate atomically: revoke old, issue new pair in the same family.
    const newPair = await this.prisma.$transaction(async (tx) => {
      const refreshTokenRaw = generateRefreshToken();
      const refreshTokenHash = hashRefreshToken(refreshTokenRaw);
      const refreshExpiresAt = ttlToDate(this.env.JWT_REFRESH_TTL);

      const created = await tx.refreshToken.create({
        data: {
          userId: stored.userId,
          tokenHash: refreshTokenHash,
          family: stored.family,
          userAgent: meta.userAgent ?? null,
          ipAddress: meta.ipAddress ?? null,
          expiresAt: refreshExpiresAt,
        },
      });

      await tx.refreshToken.update({
        where: { id: stored.id },
        data: { revokedAt: new Date(), rotatedToId: created.id },
      });

      return { refreshTokenRaw, refreshExpiresAt };
    });

    const { token: accessToken, expiresAt: accessExpiresAt } = signAccessToken(
      this.buildJwtPayload(stored.user),
      { secret: this.env.JWT_ACCESS_SECRET, ttl: this.env.JWT_ACCESS_TTL },
    );

    return {
      accessToken,
      accessTokenExpiresAt: accessExpiresAt.toISOString(),
      refreshToken: newPair.refreshTokenRaw,
      refreshTokenExpiresAt: newPair.refreshExpiresAt.toISOString(),
      user: this.mapUser(stored.user),
    };
  }

  // -------------------------------------------------------------------------
  //  Logout
  // -------------------------------------------------------------------------

  async logout(rawRefreshToken: string | undefined): Promise<void> {
    if (!rawRefreshToken) return;
    const tokenHash = hashRefreshToken(rawRefreshToken);
    await this.prisma.refreshToken.updateMany({
      where: { tokenHash, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async logoutAll(userId: string): Promise<void> {
    await this.prisma.refreshToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    void this.audit.log({
      userId,
      action: 'auth.logout_all',
      resource: 'user',
      resourceId: userId,
    });
  }

  // -------------------------------------------------------------------------
  //  Current user (/me)
  // -------------------------------------------------------------------------

  async getCurrentUser(userId: string): Promise<UserResponse> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: USER_INCLUDE,
    });
    if (!user) throw new NotFoundException('User not found');
    return this.mapUser(user);
  }

  // -------------------------------------------------------------------------
  //  Set password (initial set, or change)
  // -------------------------------------------------------------------------

  async setPassword(userId: string, input: SetPasswordInput, meta: RequestMeta): Promise<void> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException('User not found');

    if (user.passwordHash) {
      if (!input.currentPassword) {
        throw new UnauthorizedException('Current password required');
      }
      const ok = await verifyPassword(user.passwordHash, input.currentPassword);
      if (!ok) throw new UnauthorizedException('Current password is incorrect');
    }

    const newHash = await hashPassword(input.newPassword, {
      memoryCost: this.env.ARGON2_MEMORY_KIB,
      timeCost: this.env.ARGON2_TIME_COST,
      parallelism: this.env.ARGON2_PARALLELISM,
    });

    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({ where: { id: userId }, data: { passwordHash: newHash } });
      // Revoke every active session — force re-login on every device.
      await tx.refreshToken.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    });

    void this.audit.log({
      userId,
      action: 'auth.password_changed',
      resource: 'user',
      resourceId: userId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
  }

  // -------------------------------------------------------------------------
  //  Helpers
  // -------------------------------------------------------------------------

  /** Issue an access+refresh pair for a brand-new login (new family). */
  private async issueTokenPair(
    user: NonNullable<Awaited<ReturnType<typeof this.findUserWithRelations>>>,
    meta: RequestMeta,
  ): Promise<AuthResponse> {
    const family = generateRefreshTokenFamily();
    const refreshTokenRaw = generateRefreshToken();
    const refreshTokenHash = hashRefreshToken(refreshTokenRaw);
    const refreshExpiresAt = new Date(Date.now() + parseTtl(this.env.JWT_REFRESH_TTL));

    await this.prisma.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash: refreshTokenHash,
        family,
        userAgent: meta.userAgent ?? null,
        ipAddress: meta.ipAddress ?? null,
        expiresAt: refreshExpiresAt,
      },
    });

    const { token: accessToken, expiresAt: accessExpiresAt } = signAccessToken(
      this.buildJwtPayload(user),
      { secret: this.env.JWT_ACCESS_SECRET, ttl: this.env.JWT_ACCESS_TTL },
    );

    return {
      accessToken,
      accessTokenExpiresAt: accessExpiresAt.toISOString(),
      refreshToken: refreshTokenRaw,
      refreshTokenExpiresAt: refreshExpiresAt.toISOString(),
      user: this.mapUser(user),
    };
  }

  private buildJwtPayload(user: {
    id: string;
    email: string;
    branchId: string | null;
    role: { name: string; permissions: { key: string }[] };
  }) {
    return {
      sub: user.id,
      email: user.email,
      role: user.role.name,
      branchId: user.branchId,
      permissions: user.role.permissions.map((p) => p.key),
    };
  }

  private mapUser(user: {
    id: string;
    email: string;
    phone: string | null;
    name: string;
    status: 'ACTIVE' | 'SUSPENDED' | 'DELETED';
    emailVerified: Date | null;
    phoneVerified: Date | null;
    createdAt: Date;
    lastLoginAt: Date | null;
    role: { name: string; permissions: { key: string }[] };
    branch: { id: string; name: string; slug: string } | null;
  }): UserResponse {
    return {
      id: user.id,
      email: user.email,
      phone: user.phone,
      name: user.name,
      status: user.status,
      emailVerified: user.emailVerified !== null,
      phoneVerified: user.phoneVerified !== null,
      role: { name: user.role.name, permissions: user.role.permissions.map((p) => p.key) },
      branch: user.branch ? { id: user.branch.id, name: user.branch.name, slug: user.branch.slug } : null,
      createdAt: user.createdAt.toISOString(),
      lastLoginAt: user.lastLoginAt ? user.lastLoginAt.toISOString() : null,
    };
  }

  // Type-helper for issueTokenPair's user parameter.
  private async findUserWithRelations(userId: string) {
    return this.prisma.user.findUnique({
      where: { id: userId },
      include: USER_INCLUDE,
    });
  }
}
