/**
 * Production seed script.
 *
 * Idempotent: re-running upserts every record by stable slug / unique key.
 * Run with: `pnpm --filter @satija/db db:seed`
 *
 * Seeds:
 *   - 5 roles + base permission set
 *   - Default flagship branch
 *   - Admin user (env-overridable credentials)
 *   - 14 menu categories
 *   - 93 menu products with prices in paise
 *   - Default settings (loyalty rules, tax, etc.)
 */

import { PrismaClient, RoleName } from '@prisma/client';

const prisma = new PrismaClient();

// ---------------------------------------------------------------------------
//  Helpers
// ---------------------------------------------------------------------------

const toPaise = (rupees: number): number => Math.round(rupees * 100);

const slugify = (value: string): string =>
  value
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');

interface SeedProduct {
  name: string;
  rupees: number;
  description?: string;
  isVeg?: boolean;
  isSpicy?: boolean;
  spicyLevel?: number;
  prepTimeMinutes?: number;
  caloriesKcal?: number;
}

interface SeedCategory {
  name: string;
  iconKey: string;
  description: string;
  items: SeedProduct[];
}

// ---------------------------------------------------------------------------
//  Catalog data — every menu item, exactly as priced
// ---------------------------------------------------------------------------

const CATALOG: SeedCategory[] = [
  {
    name: 'Meals',
    iconKey: 'meal',
    description: 'Hearty combo meals — burger, fries, and a refreshing drink.',
    items: [
      { name: 'Aloo Tikki Burger Meal',        rupees: 140 },
      { name: 'Aloo Tikki Spicy Burger Meal',  rupees: 150, isSpicy: true, spicyLevel: 2 },
      { name: 'Nuggets Burger Meal',           rupees: 185 },
      { name: 'Veggie Burger Meal',            rupees: 160 },
      { name: 'Veggie Ginger Burger Meal',     rupees: 175 },
      { name: 'Paneer Ginger Burger Meal',     rupees: 195 },
      { name: 'Satija Special Burger Meal',    rupees: 210 },
    ],
  },
  {
    name: 'Salads',
    iconKey: 'salad',
    description: 'Fresh, crisp, and protein-packed bowls.',
    items: [
      { name: 'American Veggie Salad',         rupees: 120 },
      { name: 'Manchurian Veg Salad',          rupees: 135, isSpicy: true, spicyLevel: 1 },
      { name: 'Tandoori Paneer Salad',         rupees: 160, isSpicy: true, spicyLevel: 2 },
      { name: 'Shammi Kebab Veg Salad',        rupees: 145 },
    ],
  },
  {
    name: 'Pizza',
    iconKey: 'pizza',
    description: 'Hand-tossed crusts, premium toppings, oven-fired.',
    items: [
      { name: 'Onion Corn Pizza',              rupees: 120 },
      { name: 'Tomato Corn Pizza',             rupees: 120 },
      { name: 'Cheese Pizza',                  rupees: 135 },
      { name: 'Corn On Pizza',                 rupees: 255 },
      { name: 'Paneer Tikka Pizza',            rupees: 195, isSpicy: true, spicyLevel: 2 },
      { name: 'Spicy Paneer Pizza',            rupees: 255, isSpicy: true, spicyLevel: 3 },
      { name: 'Veg Overloaded Pizza',          rupees: 280 },
      { name: 'Satija Special Pizza',          rupees: 310 },
    ],
  },
  {
    name: 'Pasta',
    iconKey: 'pasta',
    description: 'Italian-style pasta in classic sauces.',
    items: [
      { name: 'White Sauce Pasta',             rupees: 145 },
      { name: 'Red Sauce Pasta',               rupees: 160 },
      { name: 'Mix Sauce Pasta',               rupees: 175 },
      { name: 'Italian Red Sauce Pasta',       rupees: 200 },
      { name: 'Italian White Sauce Pasta',     rupees: 200 },
      { name: 'Italian Mixed Sauce Pasta',     rupees: 200 },
    ],
  },
  {
    name: 'Burgers',
    iconKey: 'burger',
    description: 'Stacked patties on toasted buns.',
    items: [
      { name: 'Aloo Tikki Burger',             rupees: 60 },
      { name: 'Veggie Burger',                 rupees: 80 },
      { name: 'Paneer Ginger Burger',          rupees: 115 },
      { name: 'Satija Special Burger',         rupees: 130 },
    ],
  },
  {
    name: 'Sandwiches & Subs',
    iconKey: 'sandwich',
    description: 'Cold, grilled, and oven-toasted sandwiches.',
    items: [
      { name: 'Cold Sandwich',                 rupees: 80 },
      { name: 'Mixed Veg Grilled Sandwich',    rupees: 105 },
      { name: 'Grilled Paneer Sandwich',       rupees: 120 },
      { name: 'Super Veg Sandwich',            rupees: 145 },
      { name: 'American Veggie Sub Sandwich',  rupees: 135 },
      { name: 'Tandoori Paneer Sub Sandwich',  rupees: 175, isSpicy: true, spicyLevel: 2 },
    ],
  },
  {
    name: 'Snacks',
    iconKey: 'snacks',
    description: 'Crispy bites, sides, and street-food classics.',
    items: [
      { name: 'Potato Balls',                  rupees: 80 },
      { name: 'Momos',                         rupees: 80 },
      { name: 'Veg Nuggets',                   rupees: 120 },
      { name: 'Salted Fries',                  rupees: 80 },
      { name: 'Peri Peri Fries',               rupees: 100, isSpicy: true, spicyLevel: 2 },
      { name: 'Loaded Cheesy Fries',           rupees: 135 },
      { name: 'Stuffed Garlic Bread',          rupees: 120 },
      { name: 'Paneer Garlic Bread',           rupees: 135 },
      { name: 'Crispy Momos',                  rupees: 105, isSpicy: true, spicyLevel: 1 },
      { name: 'Spring Roll',                   rupees: 110 },
    ],
  },
  {
    name: 'Wraps',
    iconKey: 'wrap',
    description: 'Hand-rolled wraps with fillings to match every craving.',
    items: [
      { name: 'Potato Wrap',                   rupees: 95 },
      { name: 'Crispy Veg Wrap',               rupees: 110 },
      { name: 'Nuggets Wrap',                  rupees: 120 },
      { name: 'Paneer & Cheesy Wrap',          rupees: 135 },
      { name: 'Super Veg Wrap',                rupees: 150 },
    ],
  },
  {
    name: 'Desserts',
    iconKey: 'dessert',
    description: 'Sweet endings — warm, gooey, and indulgent.',
    items: [
      { name: 'Red Velvet Butter Roll',        rupees: 40 },
      { name: 'Chocolate Butter Roll',         rupees: 40 },
      { name: 'Brownie',                       rupees: 65 },
      { name: 'Choco Lava',                    rupees: 65 },
    ],
  },
  {
    name: 'Cakes',
    iconKey: 'cake',
    description: 'Whole cakes, baked fresh — order ahead for occasions.',
    items: [
      { name: 'Strawberry Cake',               rupees: 350, prepTimeMinutes: 60 },
      { name: 'Pineapple Cake',                rupees: 350, prepTimeMinutes: 60 },
      { name: 'Butterscotch Cake',             rupees: 350, prepTimeMinutes: 60 },
      { name: 'Blueberry Cake',                rupees: 350, prepTimeMinutes: 60 },
      { name: 'Blackcurrant Cake',             rupees: 350, prepTimeMinutes: 60 },
      { name: 'Mango Cake',                    rupees: 350, prepTimeMinutes: 60 },
      { name: 'Red Velvet Cake',               rupees: 400, prepTimeMinutes: 60 },
      { name: 'Chocolate Cake',                rupees: 400, prepTimeMinutes: 60 },
      { name: 'Fruit Cake',                    rupees: 475, prepTimeMinutes: 60 },
      { name: 'Choco Chips Cake',              rupees: 475, prepTimeMinutes: 60 },
    ],
  },
  {
    name: 'Pastries',
    iconKey: 'pastry',
    description: 'Single-serve slices baked daily.',
    items: [
      { name: 'Pineapple Pastry',              rupees: 25 },
      { name: 'Chocolate Pastry',              rupees: 25 },
      { name: 'Red Velvet Pastry',             rupees: 35 },
      { name: 'Black Forest Pastry',           rupees: 35 },
      { name: 'Truffle Pastry',                rupees: 65 },
      { name: 'Choco Mousse Pastry',           rupees: 65 },
    ],
  },
  {
    name: 'Drinks & Shakes',
    iconKey: 'drink',
    description: 'Cold drinks, mocktails, and thick shakes.',
    items: [
      { name: 'Cold Coffee',                   rupees: 120 },
      { name: 'Oreo Shake',                    rupees: 120 },
      { name: 'Brownie Shake',                 rupees: 135 },
      { name: 'KitKat Shake',                  rupees: 145 },
      { name: 'Lemonade',                      rupees: 105 },
      { name: 'Watermelon Mocktail',           rupees: 105 },
      { name: 'Blue Lagoon Mojito',            rupees: 105 },
      { name: 'Mint Mojito',                   rupees: 120 },
    ],
  },
  {
    name: 'Special Combos',
    iconKey: 'combo',
    description: 'Curated combos for solo, couple, and family appetites.',
    items: [
      { name: 'Pizza Combo',                   rupees: 850, prepTimeMinutes: 25 },
      { name: 'Pasta Combo',                   rupees: 500, prepTimeMinutes: 20 },
      { name: 'Sandwich Combo',                rupees: 440 },
      { name: 'Garlic Bread Combo',            rupees: 300 },
      { name: 'Snack Combo',                   rupees: 460 },
      { name: 'Wrap Combo',                    rupees: 360 },
      { name: 'Couple Combo 1',                rupees: 240 },
      { name: 'Couple Combo 2',                rupees: 240 },
      { name: 'Couple Combo 3',                rupees: 479 },
      { name: 'Family Combo 1',                rupees: 335 },
      { name: 'Family Combo 2',                rupees: 350 },
      { name: 'Family Combo 3',                rupees: 430 },
    ],
  },
  {
    name: 'Special Cakes',
    iconKey: 'special-cake',
    description: 'Bento, matki, and signature celebration cakes.',
    items: [
      { name: 'Bento Cake 150G',               rupees: 245, prepTimeMinutes: 90 },
      { name: 'Bento Cake 250G',               rupees: 295, prepTimeMinutes: 90 },
      { name: 'Matki Cake 500G',               rupees: 350, prepTimeMinutes: 90 },
    ],
  },
];

// ---------------------------------------------------------------------------
//  RBAC: roles & base permission set
// ---------------------------------------------------------------------------

const PERMISSIONS: { key: string; description: string }[] = [
  // Catalog
  { key: 'catalog:read',           description: 'View categories and products' },
  { key: 'catalog:write',          description: 'Create / update categories and products' },
  { key: 'catalog:delete',         description: 'Delete categories and products' },
  // Orders
  { key: 'orders:read',            description: 'View orders' },
  { key: 'orders:create',          description: 'Place orders' },
  { key: 'orders:update',          description: 'Update order status' },
  { key: 'orders:cancel',          description: 'Cancel orders' },
  { key: 'orders:refund',          description: 'Issue refunds' },
  // Kitchen
  { key: 'kitchen:read',           description: 'View kitchen queue' },
  { key: 'kitchen:update',         description: 'Update kitchen status' },
  // Inventory
  { key: 'inventory:read',         description: 'View stock levels' },
  { key: 'inventory:write',        description: 'Update stock and suppliers' },
  // Customers
  { key: 'customers:read',         description: 'View customer profiles' },
  { key: 'customers:write',        description: 'Update customer profiles' },
  // Loyalty
  { key: 'loyalty:read',           description: 'View loyalty data' },
  { key: 'loyalty:adjust',         description: 'Adjust loyalty points' },
  // Reservations
  { key: 'reservations:read',      description: 'View reservations' },
  { key: 'reservations:write',     description: 'Manage reservations' },
  // Employees
  { key: 'employees:read',         description: 'View employee data' },
  { key: 'employees:write',        description: 'Manage employees' },
  // Analytics
  { key: 'analytics:read',         description: 'View dashboards' },
  // AI
  { key: 'ai:consult',             description: 'Use the AI consultant' },
  // System
  { key: 'settings:read',          description: 'View settings' },
  { key: 'settings:write',         description: 'Update settings' },
  { key: 'audit:read',             description: 'View audit log' },
  { key: 'branches:read:all',      description: 'View all branches (super-admin)' },
];

const ROLE_PERMISSIONS: Record<RoleName, string[]> = {
  ADMIN: PERMISSIONS.map((p) => p.key), // every permission
  MANAGER: [
    'catalog:read', 'catalog:write',
    'orders:read', 'orders:update', 'orders:cancel', 'orders:refund',
    'kitchen:read',
    'inventory:read', 'inventory:write',
    'customers:read', 'customers:write',
    'loyalty:read', 'loyalty:adjust',
    'reservations:read', 'reservations:write',
    'employees:read', 'employees:write',
    'analytics:read',
    'ai:consult',
    'settings:read',
  ],
  CASHIER: [
    'catalog:read',
    'orders:read', 'orders:create', 'orders:update', 'orders:cancel',
    'customers:read', 'customers:write',
    'loyalty:read',
    'reservations:read', 'reservations:write',
  ],
  KITCHEN_STAFF: [
    'catalog:read',
    'orders:read',
    'kitchen:read', 'kitchen:update',
  ],
  CUSTOMER: [
    'catalog:read',
    'orders:create',
    'reservations:write',
  ],
};

// ---------------------------------------------------------------------------
//  Settings
// ---------------------------------------------------------------------------

const DEFAULT_SETTINGS: { key: string; value: unknown; description: string }[] = [
  { key: 'loyalty.earn_rate_paise_per_point',
    value: 1000,
    description: 'Customer earns 1 loyalty point for every ₹10 spent' },
  { key: 'loyalty.redeem_rate_paise_per_point',
    value: 100,
    description: '1 loyalty point redeems for ₹1 off' },
  { key: 'loyalty.tier_thresholds_paise',
    value: { BRONZE: 0, SILVER: 500_000, GOLD: 2_000_000, PLATINUM: 10_000_000 },
    description: 'Lifetime spend thresholds (in paise) per membership tier' },
  { key: 'loyalty.referral_bonus_points',
    value: 50,
    description: 'Points awarded to referrer when a referee places their first order' },
  { key: 'tax.default_gst_rate',
    value: 5,
    description: 'Default GST rate (%) when product does not override' },
  { key: 'orders.cancellation_window_minutes',
    value: 5,
    description: 'Minutes after placement during which a customer may cancel' },
  { key: 'reservations.default_duration_minutes',
    value: 90,
    description: 'Default table reservation duration' },
  { key: 'reservations.advance_window_days',
    value: 30,
    description: 'How many days in advance reservations can be made' },
];

// ---------------------------------------------------------------------------
//  Seed runner
// ---------------------------------------------------------------------------

async function seedRolesAndPermissions(): Promise<Map<RoleName, string>> {
  console.log('› Seeding permissions...');
  for (const p of PERMISSIONS) {
    await prisma.permission.upsert({
      where: { key: p.key },
      update: { description: p.description },
      create: p,
    });
  }

  console.log('› Seeding roles...');
  const roleIdByName = new Map<RoleName, string>();
  for (const roleName of Object.keys(ROLE_PERMISSIONS) as RoleName[]) {
    const permissionKeys = ROLE_PERMISSIONS[roleName];
    const role = await prisma.role.upsert({
      where: { name: roleName },
      update: {
        permissions: {
          set: permissionKeys.map((key) => ({ key })),
        },
      },
      create: {
        name: roleName,
        description: `${roleName} role`,
        permissions: {
          connect: permissionKeys.map((key) => ({ key })),
        },
      },
    });
    roleIdByName.set(roleName, role.id);
  }
  return roleIdByName;
}

async function seedDefaultBranch(): Promise<string> {
  console.log('› Seeding default branch...');
  const slug = process.env.DEFAULT_BRANCH_SLUG ?? 'satija-flagship';
  const branch = await prisma.branch.upsert({
    where: { slug },
    update: {},
    create: {
      name: 'Satija Flagship',
      slug,
      description: 'The flagship Satija outlet — dine-in, takeaway, delivery, and reservations.',
      address: 'Plot 12, Main Market',
      city: 'New Delhi',
      state: 'Delhi',
      postalCode: '110001',
      country: 'IN',
      phone: '+911100000000',
      email: 'flagship@satija.example',
      timezone: 'Asia/Kolkata',
      currency: 'INR',
      isActive: true,
    },
  });
  return branch.id;
}

async function seedAdminUser(roleIdByName: Map<RoleName, string>, branchId: string): Promise<void> {
  // Password hashing happens in @satija/auth (Phase 2). For seed we leave
  // passwordHash null and the OAuth flow is the only login path until then,
  // OR the deploy operator runs `pnpm api auth:set-password` after Phase 2.
  // This keeps the seed truly production-safe (no hardcoded password).
  console.log('› Seeding admin user...');
  const adminRoleId = roleIdByName.get('ADMIN');
  if (!adminRoleId) throw new Error('ADMIN role not seeded');

  const email = process.env.SEED_ADMIN_EMAIL ?? 'admin@satija.example';
  await prisma.user.upsert({
    where: { email },
    update: {
      roleId: adminRoleId,
      branchId,
    },
    create: {
      email,
      name: 'Satija Admin',
      roleId: adminRoleId,
      branchId,
      status: 'ACTIVE',
    },
  });
}

async function seedCatalog(): Promise<{ categories: number; products: number }> {
  console.log('› Seeding categories and products...');
  let categoryCount = 0;
  let productCount = 0;

  for (let i = 0; i < CATALOG.length; i++) {
    const category = CATALOG[i];
    if (!category) continue;

    const categorySlug = slugify(category.name);
    const dbCategory = await prisma.category.upsert({
      where: { slug: categorySlug },
      update: {
        name: category.name,
        description: category.description,
        iconKey: category.iconKey,
        sortOrder: i,
      },
      create: {
        name: category.name,
        slug: categorySlug,
        description: category.description,
        iconKey: category.iconKey,
        sortOrder: i,
        isActive: true,
      },
    });
    categoryCount += 1;

    for (const item of category.items) {
      const productSlug = slugify(item.name);
      await prisma.product.upsert({
        where: { slug: productSlug },
        update: {
          name: item.name,
          description: item.description,
          categoryId: dbCategory.id,
          priceInPaise: toPaise(item.rupees),
          isVeg: item.isVeg ?? true,
          isSpicy: item.isSpicy ?? false,
          spicyLevel: item.spicyLevel ?? 0,
          prepTimeMinutes: item.prepTimeMinutes ?? 15,
          caloriesKcal: item.caloriesKcal ?? null,
          isActive: true,
          isAvailable: true,
        },
        create: {
          name: item.name,
          slug: productSlug,
          description: item.description ?? null,
          categoryId: dbCategory.id,
          priceInPaise: toPaise(item.rupees),
          taxRate: 5,
          isVeg: item.isVeg ?? true,
          isSpicy: item.isSpicy ?? false,
          spicyLevel: item.spicyLevel ?? 0,
          prepTimeMinutes: item.prepTimeMinutes ?? 15,
          caloriesKcal: item.caloriesKcal ?? null,
          isActive: true,
          isAvailable: true,
        },
      });
      productCount += 1;
    }
  }

  return { categories: categoryCount, products: productCount };
}

async function seedSettings(): Promise<void> {
  console.log('› Seeding default settings...');
  // Postgres treats NULL as distinct in unique constraints, so a compound
  // unique on [scope, branchId, key] does NOT prevent duplicates when
  // branchId is null. We use findFirst + update/create to keep the seed
  // truly idempotent for global settings.
  for (const setting of DEFAULT_SETTINGS) {
    const existing = await prisma.setting.findFirst({
      where: { scope: 'GLOBAL', branchId: null, key: setting.key },
      select: { id: true },
    });
    if (existing) {
      await prisma.setting.update({
        where: { id: existing.id },
        data: { value: setting.value as never },
      });
    } else {
      await prisma.setting.create({
        data: {
          scope: 'GLOBAL',
          key: setting.key,
          value: setting.value as never,
        },
      });
    }
  }
}

async function main(): Promise<void> {
  const startedAt = Date.now();
  console.log('▶ Satija seed starting...');

  const roleIdByName = await seedRolesAndPermissions();
  const branchId = await seedDefaultBranch();
  await seedAdminUser(roleIdByName, branchId);
  const { categories, products } = await seedCatalog();
  await seedSettings();

  const elapsedMs = Date.now() - startedAt;
  console.log('✔ Seed complete');
  console.log(`  · ${PERMISSIONS.length} permissions`);
  console.log(`  · ${Object.keys(ROLE_PERMISSIONS).length} roles`);
  console.log(`  · 1 branch`);
  console.log(`  · 1 admin user`);
  console.log(`  · ${categories} categories`);
  console.log(`  · ${products} products`);
  console.log(`  · ${DEFAULT_SETTINGS.length} settings`);
  console.log(`  · ${elapsedMs}ms`);
}

main()
  .catch((err) => {
    console.error('✖ Seed failed', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
