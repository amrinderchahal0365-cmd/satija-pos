import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { PrismaClient } from '@satija/db';
import type {
  CategoryResponse,
  CreateCategoryInput,
  PaginatedResponse,
  UpdateCategoryInput,
} from '@satija/types';

import { PRISMA_CLIENT } from '../prisma/prisma.module';

@Injectable()
export class CategoriesService {
  constructor(@Inject(PRISMA_CLIENT) private readonly prisma: PrismaClient) {}

  async list(query: {
    page: number;
    pageSize: number;
    q?: string;
    isActive?: boolean;
  }): Promise<PaginatedResponse<CategoryResponse>> {
    const { page, pageSize, q, isActive } = query;
    const where = {
      ...(isActive !== undefined ? { isActive } : {}),
      ...(q
        ? {
            OR: [
              { name: { contains: q, mode: 'insensitive' as const } },
              { slug: { contains: q.toLowerCase() } },
            ],
          }
        : {}),
    };

    const [totalCount, items] = await this.prisma.$transaction([
      this.prisma.category.count({ where }),
      this.prisma.category.findMany({
        where,
        orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: { _count: { select: { products: { where: { deletedAt: null } } } } },
      }),
    ]);

    return {
      data: items.map(mapCategory),
      pagination: {
        page,
        pageSize,
        totalCount,
        totalPages: Math.max(1, Math.ceil(totalCount / pageSize)),
      },
    };
  }

  async findById(id: string): Promise<CategoryResponse> {
    const cat = await this.prisma.category.findUnique({
      where: { id },
      include: { _count: { select: { products: { where: { deletedAt: null } } } } },
    });
    if (!cat) throw new NotFoundException('Category not found');
    return mapCategory(cat);
  }

  async findBySlug(slug: string): Promise<CategoryResponse> {
    const cat = await this.prisma.category.findUnique({
      where: { slug },
      include: { _count: { select: { products: { where: { deletedAt: null } } } } },
    });
    if (!cat) throw new NotFoundException('Category not found');
    return mapCategory(cat);
  }

  async create(input: CreateCategoryInput): Promise<CategoryResponse> {
    const created = await this.prisma.category.create({
      data: input,
      include: { _count: { select: { products: { where: { deletedAt: null } } } } },
    });
    return mapCategory(created);
  }

  async update(id: string, input: UpdateCategoryInput): Promise<CategoryResponse> {
    await this.findById(id);
    const updated = await this.prisma.category.update({
      where: { id },
      data: input,
      include: { _count: { select: { products: { where: { deletedAt: null } } } } },
    });
    return mapCategory(updated);
  }

  async remove(id: string): Promise<void> {
    await this.findById(id);
    await this.prisma.category.update({ where: { id }, data: { isActive: false } });
  }
}

function mapCategory(cat: {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  imageUrl: string | null;
  iconKey: string | null;
  sortOrder: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  _count?: { products: number };
}): CategoryResponse {
  return {
    id: cat.id,
    name: cat.name,
    slug: cat.slug,
    description: cat.description,
    imageUrl: cat.imageUrl,
    iconKey: cat.iconKey,
    sortOrder: cat.sortOrder,
    isActive: cat.isActive,
    productCount: cat._count?.products,
    createdAt: cat.createdAt.toISOString(),
    updatedAt: cat.updatedAt.toISOString(),
  };
}
