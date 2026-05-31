import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { PrismaClient } from '@satija/db';
import type {
  BranchResponse,
  CreateBranchInput,
  PaginatedResponse,
  UpdateBranchInput,
} from '@satija/types';

import { PRISMA_CLIENT } from '../prisma/prisma.module';

@Injectable()
export class BranchesService {
  constructor(@Inject(PRISMA_CLIENT) private readonly prisma: PrismaClient) {}

  async list(query: {
    page: number;
    pageSize: number;
    q?: string;
    isActive?: boolean;
  }): Promise<PaginatedResponse<BranchResponse>> {
    const { page, pageSize, q, isActive } = query;
    const where = {
      ...(isActive !== undefined ? { isActive } : {}),
      ...(q
        ? {
            OR: [
              { name: { contains: q, mode: 'insensitive' as const } },
              { city: { contains: q, mode: 'insensitive' as const } },
              { slug: { contains: q.toLowerCase() } },
            ],
          }
        : {}),
    };

    const [totalCount, items] = await this.prisma.$transaction([
      this.prisma.branch.count({ where }),
      this.prisma.branch.findMany({
        where,
        orderBy: { name: 'asc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);

    return {
      data: items.map(mapBranch),
      pagination: {
        page,
        pageSize,
        totalCount,
        totalPages: Math.max(1, Math.ceil(totalCount / pageSize)),
      },
    };
  }

  async findById(id: string): Promise<BranchResponse> {
    const branch = await this.prisma.branch.findUnique({ where: { id } });
    if (!branch) throw new NotFoundException('Branch not found');
    return mapBranch(branch);
  }

  async findBySlug(slug: string): Promise<BranchResponse> {
    const branch = await this.prisma.branch.findUnique({ where: { slug } });
    if (!branch) throw new NotFoundException('Branch not found');
    return mapBranch(branch);
  }

  async create(input: CreateBranchInput): Promise<BranchResponse> {
    const branch = await this.prisma.branch.create({
      data: {
        name: input.name,
        slug: input.slug,
        description: input.description,
        address: input.address,
        city: input.city,
        state: input.state,
        postalCode: input.postalCode,
        country: input.country,
        phone: input.phone,
        email: input.email,
        gstNumber: input.gstNumber,
        latitude: input.latitude,
        longitude: input.longitude,
        timezone: input.timezone,
        currency: input.currency,
        isActive: input.isActive,
      },
    });
    return mapBranch(branch);
  }

  async update(id: string, input: UpdateBranchInput): Promise<BranchResponse> {
    await this.findById(id);
    const branch = await this.prisma.branch.update({ where: { id }, data: input });
    return mapBranch(branch);
  }

  async remove(id: string): Promise<void> {
    await this.findById(id);
    await this.prisma.branch.update({ where: { id }, data: { isActive: false } });
  }
}

function mapBranch(branch: {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  address: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  phone: string | null;
  email: string | null;
  gstNumber: string | null;
  latitude: { toString(): string } | null;
  longitude: { toString(): string } | null;
  timezone: string;
  currency: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}): BranchResponse {
  return {
    id: branch.id,
    name: branch.name,
    slug: branch.slug,
    description: branch.description,
    address: branch.address,
    city: branch.city,
    state: branch.state,
    postalCode: branch.postalCode,
    country: branch.country,
    phone: branch.phone,
    email: branch.email,
    gstNumber: branch.gstNumber,
    latitude: branch.latitude ? Number(branch.latitude.toString()) : null,
    longitude: branch.longitude ? Number(branch.longitude.toString()) : null,
    timezone: branch.timezone,
    currency: branch.currency,
    isActive: branch.isActive,
    createdAt: branch.createdAt.toISOString(),
    updatedAt: branch.updatedAt.toISOString(),
  };
}
