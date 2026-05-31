import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, type PrismaClient } from '@satija/db';
import type {
  CreateProductInput,
  ListProductsQuery,
  PaginatedResponse,
  ProductResponse,
  UpdateProductInput,
} from '@satija/types';

import { PRISMA_CLIENT } from '../prisma/prisma.module';

const PRODUCT_INCLUDE = {
  category: { select: { id: true, name: true, slug: true } },
} as const;

@Injectable()
export class ProductsService {
  constructor(@Inject(PRISMA_CLIENT) private readonly prisma: PrismaClient) {}

  async list(query: ListProductsQuery): Promise<PaginatedResponse<ProductResponse>> {
    const {
      page,
      pageSize,
      q,
      categoryId,
      categorySlug,
      isActive,
      isAvailable,
      isVeg,
      minPrice,
      maxPrice,
      sort,
      dir,
    } = query;

    const where: Prisma.ProductWhereInput = {
      deletedAt: null,
      ...(isActive !== undefined ? { isActive } : {}),
      ...(isAvailable !== undefined ? { isAvailable } : {}),
      ...(isVeg !== undefined ? { isVeg } : {}),
      ...(categoryId ? { categoryId } : {}),
      ...(categorySlug ? { category: { slug: categorySlug } } : {}),
      ...(minPrice !== undefined || maxPrice !== undefined
        ? {
            priceInPaise: {
              ...(minPrice !== undefined ? { gte: minPrice } : {}),
              ...(maxPrice !== undefined ? { lte: maxPrice } : {}),
            },
          }
        : {}),
      ...(q
        ? {
            OR: [
              { name: { contains: q, mode: 'insensitive' as const } },
              { description: { contains: q, mode: 'insensitive' as const } },
              { shortDescription: { contains: q, mode: 'insensitive' as const } },
            ],
          }
        : {}),
    };

    const orderBy = this.buildOrderBy(sort, dir);

    const [totalCount, items] = await this.prisma.$transaction([
      this.prisma.product.count({ where }),
      this.prisma.product.findMany({
        where,
        include: PRODUCT_INCLUDE,
        orderBy,
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);

    return {
      data: items.map(mapProduct),
      pagination: {
        page,
        pageSize,
        totalCount,
        totalPages: Math.max(1, Math.ceil(totalCount / pageSize)),
      },
    };
  }

  async findById(id: string): Promise<ProductResponse> {
    const product = await this.prisma.product.findFirst({
      where: { id, deletedAt: null },
      include: PRODUCT_INCLUDE,
    });
    if (!product) throw new NotFoundException('Product not found');
    return mapProduct(product);
  }

  async findBySlug(slug: string): Promise<ProductResponse> {
    const product = await this.prisma.product.findFirst({
      where: { slug, deletedAt: null },
      include: PRODUCT_INCLUDE,
    });
    if (!product) throw new NotFoundException('Product not found');
    return mapProduct(product);
  }

  async create(input: CreateProductInput): Promise<ProductResponse> {
    const created = await this.prisma.product.create({
      data: {
        name: input.name,
        slug: input.slug,
        description: input.description,
        shortDescription: input.shortDescription,
        categoryId: input.categoryId,
        priceInPaise: input.priceInPaise,
        costInPaise: input.costInPaise,
        taxRate: input.taxRate,
        isTaxInclusive: input.isTaxInclusive,
        imageUrl: input.imageUrl,
        galleryUrls: input.galleryUrls,
        isActive: input.isActive,
        isAvailable: input.isAvailable,
        isVeg: input.isVeg,
        isVegan: input.isVegan,
        isGlutenFree: input.isGlutenFree,
        isSpicy: input.isSpicy,
        spicyLevel: input.spicyLevel,
        allergens: input.allergens,
        caloriesKcal: input.caloriesKcal,
        servingNotes: input.servingNotes,
        prepTimeMinutes: input.prepTimeMinutes,
        inventoryId: input.inventoryId,
      },
      include: PRODUCT_INCLUDE,
    });
    return mapProduct(created);
  }

  async update(id: string, input: UpdateProductInput): Promise<ProductResponse> {
    await this.findById(id);
    const updated = await this.prisma.product.update({
      where: { id },
      data: input,
      include: PRODUCT_INCLUDE,
    });
    return mapProduct(updated);
  }

  async softDelete(id: string): Promise<void> {
    await this.findById(id);
    await this.prisma.product.update({
      where: { id },
      data: { isActive: false, isAvailable: false, deletedAt: new Date() },
    });
  }

  private buildOrderBy(
    sort: ListProductsQuery['sort'],
    dir: ListProductsQuery['dir'],
  ): Prisma.ProductOrderByWithRelationInput {
    switch (sort) {
      case 'price':
        return { priceInPaise: dir };
      case 'name':
        return { name: dir };
      case 'created':
        return { createdAt: dir };
      case 'popularity':
      default:
        return { popularityScore: dir };
    }
  }
}

function mapProduct(product: {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  shortDescription: string | null;
  category: { id: string; name: string; slug: string };
  priceInPaise: number;
  taxRate: { toString(): string };
  isTaxInclusive: boolean;
  imageUrl: string | null;
  galleryUrls: string[];
  isActive: boolean;
  isAvailable: boolean;
  isVeg: boolean;
  isVegan: boolean;
  isGlutenFree: boolean;
  isSpicy: boolean;
  spicyLevel: number;
  allergens: string[];
  caloriesKcal: number | null;
  servingNotes: string | null;
  prepTimeMinutes: number;
  popularityScore: number;
  createdAt: Date;
  updatedAt: Date;
}): ProductResponse {
  return {
    id: product.id,
    name: product.name,
    slug: product.slug,
    description: product.description,
    shortDescription: product.shortDescription,
    category: product.category,
    priceInPaise: product.priceInPaise,
    taxRate: Number(product.taxRate.toString()),
    isTaxInclusive: product.isTaxInclusive,
    imageUrl: product.imageUrl,
    galleryUrls: product.galleryUrls,
    isActive: product.isActive,
    isAvailable: product.isAvailable,
    isVeg: product.isVeg,
    isVegan: product.isVegan,
    isGlutenFree: product.isGlutenFree,
    isSpicy: product.isSpicy,
    spicyLevel: product.spicyLevel,
    allergens: product.allergens,
    caloriesKcal: product.caloriesKcal,
    servingNotes: product.servingNotes,
    prepTimeMinutes: product.prepTimeMinutes,
    popularityScore: product.popularityScore,
    createdAt: product.createdAt.toISOString(),
    updatedAt: product.updatedAt.toISOString(),
  };
}
