/**
 * Re-exports of generated Prisma enum types for convenient consumption
 * by apps without importing from `@prisma/client` directly. Keeping the
 * `@prisma/client` import surface thin makes future schema renames safe.
 */

export {
  AttendanceStatus,
  CouponType,
  Gender,
  InventoryLogType,
  InventoryUnit,
  KitchenStatus,
  LoyaltyTxnType,
  MembershipTier,
  NotificationChannel,
  NotificationStatus,
  OAuthProvider,
  OrderSource,
  OrderStatus,
  OrderType,
  PaymentGateway,
  PaymentMethod,
  PaymentStatus,
  PurchaseStatus,
  RefundStatus,
  ReservationStatus,
  RoleName,
  SettingScope,
  UserStatus,
  AIReportType,
} from '@prisma/client';

/** Convert paise to a human-readable rupees string (e.g. 14000 → "₹140.00"). */
export function formatPaise(paise: number, locale = 'en-IN'): string {
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(paise / 100);
}

/** Convert rupees (decimal) to integer paise. Throws on non-finite input. */
export function rupeesToPaise(rupees: number): number {
  if (!Number.isFinite(rupees)) throw new TypeError('rupeesToPaise: non-finite input');
  return Math.round(rupees * 100);
}
