import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { PrismaClient } from '@satija/db';
import type {
  ListUsersQuery,
  PaginatedResponse,
  UpdateUserInput,
  UserResponse,
} from '@satija/types';

import { PRISMA_CLIENT } from '../prisma/prisma.module';

const USER_INCLUDE = {
  role: { include: { permissions: true } },
  branch: true,
} as const;

@Injectable()
export class UsersService {
  constructor(@Inject(PRISMA_CLIENT) private readonly prisma: PrismaClient) {}

  async list(query: ListUsersQuery): Promise<PaginatedResponse<UserResponse>> {
    const { page, pageSize, q, role, status, branchId } = query;

    const where = {
      deletedAt: null,
      ...(status ? { status } : {}),
      ...(branchId ? { branchId } : {}),
      ...(role ? { role: { name: role } } : {}),
      ...(q
        ? {
            OR: [
              { email: { contains: q, mode: 'insensitive' as const } },
              { name: { contains: q, mode: 'insensitive' as const } },
              { phone: { contains: q } },
            ],
          }
        : {}),
    };

    const [totalCount, users] = await this.prisma.$transaction([
      this.prisma.user.count({ where }),
      this.prisma.user.findMany({
        where,
        include: USER_INCLUDE,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);

    return {
      data: users.map(mapUser),
      pagination: {
        page,
        pageSize,
        totalCount,
        totalPages: Math.max(1, Math.ceil(totalCount / pageSize)),
      },
    };
  }

  async findById(id: string): Promise<UserResponse> {
    const user = await this.prisma.user.findFirst({
      where: { id, deletedAt: null },
      include: USER_INCLUDE,
    });
    if (!user) throw new NotFoundException('User not found');
    return mapUser(user);
  }

  async update(id: string, input: UpdateUserInput): Promise<UserResponse> {
    const user = await this.prisma.user.findFirst({
      where: { id, deletedAt: null },
      select: { id: true },
    });
    if (!user) throw new NotFoundException('User not found');

    const updated = await this.prisma.user.update({
      where: { id },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.phone !== undefined ? { phone: input.phone } : {}),
        ...(input.status !== undefined ? { status: input.status } : {}),
        ...(input.branchId !== undefined ? { branchId: input.branchId } : {}),
        ...(input.roleId !== undefined ? { roleId: input.roleId } : {}),
      },
      include: USER_INCLUDE,
    });

    return mapUser(updated);
  }

  async softDelete(id: string): Promise<void> {
    const user = await this.prisma.user.findFirst({
      where: { id, deletedAt: null },
      select: { id: true },
    });
    if (!user) throw new NotFoundException('User not found');

    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id },
        data: {
          status: 'DELETED',
          deletedAt: new Date(),
        },
      }),
      this.prisma.refreshToken.updateMany({
        where: { userId: id, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
    ]);
  }
}

function mapUser(user: {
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
