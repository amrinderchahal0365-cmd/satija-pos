/**
 * @satija/types — Zod schemas + inferred TypeScript types shared by API,
 * web, pos, kds, admin, and worker apps.
 *
 * Pattern:
 *   const fooSchema = z.object({ ... });
 *   type Foo = z.infer<typeof fooSchema>;
 * Both backend and frontend validate against the same source of truth.
 */

import { z } from 'zod';

export { z };

// ---------------------------------------------------------------------------
//  Common
// ---------------------------------------------------------------------------

export const cuidSchema = z.string().min(1).max(64);

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});
export type Pagination = z.infer<typeof paginationSchema>;

export const sortDirSchema = z.enum(['asc', 'desc']).default('desc');

export interface ApiError {
  statusCode: number;
  message: string;
  code?: string;
  errors?: Record<string, string[]>;
}

export interface PaginatedResponse<T> {
  data: T[];
  pagination: {
    page: number;
    pageSize: number;
    totalCount: number;
    totalPages: number;
  };
}

// ---------------------------------------------------------------------------
//  Auth
// ---------------------------------------------------------------------------

export const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(128, 'Password too long')
  .regex(/[a-z]/, 'Password must contain a lowercase letter')
  .regex(/[A-Z]/, 'Password must contain an uppercase letter')
  .regex(/[0-9]/, 'Password must contain a number');

export const phoneSchema = z
  .string()
  .regex(/^\+?[0-9\s-]{7,20}$/, 'Invalid phone number');

export const registerSchema = z.object({
  email: z.string().email().toLowerCase().trim(),
  password: passwordSchema,
  name: z.string().min(2).max(120).trim(),
  phone: phoneSchema.optional(),
  marketingConsent: z.boolean().default(false),
});
export type RegisterInput = z.infer<typeof registerSchema>;

export const loginSchema = z.object({
  email: z.string().email().toLowerCase().trim(),
  password: z.string().min(1).max(128),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const refreshSchema = z.object({
  refreshToken: z.string().min(10).optional(),
});
export type RefreshInput = z.infer<typeof refreshSchema>;

export const setPasswordSchema = z.object({
  currentPassword: z.string().min(1).max(128).optional(),
  newPassword: passwordSchema,
});
export type SetPasswordInput = z.infer<typeof setPasswordSchema>;

export interface AuthTokens {
  accessToken: string;
  accessTokenExpiresAt: string;
  refreshToken: string;
  refreshTokenExpiresAt: string;
}

export interface AuthResponse extends AuthTokens {
  user: UserResponse;
}

// ---------------------------------------------------------------------------
//  Users
// ---------------------------------------------------------------------------

export interface UserResponse {
  id: string;
  email: string;
  phone: string | null;
  name: string;
  status: 'ACTIVE' | 'SUSPENDED' | 'DELETED';
  emailVerified: boolean;
  phoneVerified: boolean;
  role: { name: string; permissions: string[] };
  branch: { id: string; name: string; slug: string } | null;
  createdAt: string;
  lastLoginAt: string | null;
}

export const updateUserSchema = z.object({
  name: z.string().min(2).max(120).trim().optional(),
  phone: phoneSchema.nullable().optional(),
  status: z.enum(['ACTIVE', 'SUSPENDED', 'DELETED']).optional(),
  branchId: cuidSchema.nullable().optional(),
  roleId: cuidSchema.optional(),
});
export type UpdateUserInput = z.infer<typeof updateUserSchema>;

export const listUsersSchema = paginationSchema.extend({
  q: z.string().trim().optional(),
  role: z.enum(['ADMIN', 'MANAGER', 'CASHIER', 'KITCHEN_STAFF', 'CUSTOMER']).optional(),
  status: z.enum(['ACTIVE', 'SUSPENDED', 'DELETED']).optional(),
  branchId: cuidSchema.optional(),
});
export type ListUsersQuery = z.infer<typeof listUsersSchema>;

// ---------------------------------------------------------------------------
//  Branches
// ---------------------------------------------------------------------------

const slugSchema = z
  .string()
  .min(2)
  .max(80)
  .regex(/^[a-z0-9-]+$/, 'Slug must be lowercase letters, numbers, hyphens');

export const createBranchSchema = z.object({
  name: z.string().min(2).max(120).trim(),
  slug: slugSchema,
  description: z.string().max(2000).optional(),
  address: z.string().min(3).max(500),
  city: z.string().min(1).max(120),
  state: z.string().min(1).max(120),
  postalCode: z.string().min(3).max(20),
  country: z.string().length(2).default('IN'),
  phone: phoneSchema.optional(),
  email: z.string().email().optional(),
  gstNumber: z.string().min(15).max(15).optional(),
  latitude: z.coerce.number().min(-90).max(90).optional(),
  longitude: z.coerce.number().min(-180).max(180).optional(),
  timezone: z.string().default('Asia/Kolkata'),
  currency: z.string().length(3).default('INR'),
  isActive: z.boolean().default(true),
});
export type CreateBranchInput = z.infer<typeof createBranchSchema>;

export const updateBranchSchema = createBranchSchema.partial();
export type UpdateBranchInput = z.infer<typeof updateBranchSchema>;

export const listBranchesSchema = paginationSchema.extend({
  q: z.string().trim().optional(),
  isActive: z.coerce.boolean().optional(),
});

export interface BranchResponse {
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
  latitude: number | null;
  longitude: number | null;
  timezone: string;
  currency: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

// ---------------------------------------------------------------------------
//  Categories
// ---------------------------------------------------------------------------

export const createCategorySchema = z.object({
  name: z.string().min(2).max(120).trim(),
  slug: slugSchema,
  description: z.string().max(2000).optional(),
  imageUrl: z.string().url().optional(),
  iconKey: z.string().max(60).optional(),
  sortOrder: z.coerce.number().int().min(0).default(0),
  isActive: z.boolean().default(true),
});
export type CreateCategoryInput = z.infer<typeof createCategorySchema>;

export const updateCategorySchema = createCategorySchema.partial();
export type UpdateCategoryInput = z.infer<typeof updateCategorySchema>;

export const listCategoriesSchema = paginationSchema.extend({
  q: z.string().trim().optional(),
  isActive: z.coerce.boolean().optional(),
});

export interface CategoryResponse {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  imageUrl: string | null;
  iconKey: string | null;
  sortOrder: number;
  isActive: boolean;
  productCount?: number;
  createdAt: string;
  updatedAt: string;
}

// ---------------------------------------------------------------------------
//  Products
// ---------------------------------------------------------------------------

export const createProductSchema = z.object({
  name: z.string().min(2).max(180).trim(),
  slug: slugSchema,
  description: z.string().max(4000).optional(),
  shortDescription: z.string().max(280).optional(),
  categoryId: cuidSchema,
  priceInPaise: z.coerce.number().int().min(0).max(10_000_000),
  costInPaise: z.coerce.number().int().min(0).optional(),
  taxRate: z.coerce.number().min(0).max(50).default(5),
  isTaxInclusive: z.boolean().default(false),
  imageUrl: z.string().url().optional(),
  galleryUrls: z.array(z.string().url()).max(10).default([]),
  isActive: z.boolean().default(true),
  isAvailable: z.boolean().default(true),
  isVeg: z.boolean().default(true),
  isVegan: z.boolean().default(false),
  isGlutenFree: z.boolean().default(false),
  isSpicy: z.boolean().default(false),
  spicyLevel: z.coerce.number().int().min(0).max(3).default(0),
  allergens: z.array(z.string().max(40)).max(20).default([]),
  caloriesKcal: z.coerce.number().int().min(0).max(5000).optional(),
  servingNotes: z.string().max(280).optional(),
  prepTimeMinutes: z.coerce.number().int().min(1).max(360).default(15),
  inventoryId: cuidSchema.nullable().optional(),
});
export type CreateProductInput = z.infer<typeof createProductSchema>;

export const updateProductSchema = createProductSchema.partial();
export type UpdateProductInput = z.infer<typeof updateProductSchema>;

export const listProductsSchema = paginationSchema.extend({
  q: z.string().trim().optional(),
  categoryId: cuidSchema.optional(),
  categorySlug: slugSchema.optional(),
  isActive: z.coerce.boolean().optional(),
  isAvailable: z.coerce.boolean().optional(),
  isVeg: z.coerce.boolean().optional(),
  minPrice: z.coerce.number().int().min(0).optional(),
  maxPrice: z.coerce.number().int().min(0).optional(),
  sort: z.enum(['popularity', 'price', 'name', 'created']).default('popularity'),
  dir: sortDirSchema,
});
export type ListProductsQuery = z.infer<typeof listProductsSchema>;

export interface ProductResponse {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  shortDescription: string | null;
  category: { id: string; name: string; slug: string };
  priceInPaise: number;
  taxRate: number;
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
  createdAt: string;
  updatedAt: string;
}
