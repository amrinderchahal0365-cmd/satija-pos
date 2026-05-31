import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import type { PrismaClient } from '@satija/db';
import { PRISMA_CLIENT } from '../prisma/prisma.module';

export interface CouponPreview {
  code: string;
  name: string;
  description: string | null;
  type: 'PERCENT' | 'FLAT' | 'FREE_DELIVERY' | 'BUY_X_GET_Y';
  discountValue: number;
  maxDiscountInPaise: number | null;
  minOrderInPaise: number;
  validUntil: string;
}

/**
 * Public-facing coupon validation — used by the /checkout page to give
 * customers instant feedback before they commit. The OrderPricingService
 * is the authoritative validator at place-time; this is a read-only
 * preview that intentionally repeats the same checks.
 */
@Injectable()
export class CouponsService {
  constructor(@Inject(PRISMA_CLIENT) private readonly prisma: PrismaClient) {}

  async validate(code: string, customerId: string | null, subtotalInPaise: number): Promise<CouponPreview> {
    const coupon = await this.prisma.coupon.findUnique({ where: { code } });
    if (!coupon || !coupon.isActive) throw new BadRequestException(`Coupon ${code} is not valid`);

    const now = new Date();
    if (coupon.validFrom > now || coupon.validTo < now) {
      throw new BadRequestException(`Coupon ${code} is not active right now`);
    }
    if (subtotalInPaise > 0 && subtotalInPaise < coupon.minOrderInPaise) {
      throw new BadRequestException(
        `Coupon ${code} requires a minimum order of ₹${(coupon.minOrderInPaise / 100).toFixed(0)}`,
      );
    }
    if (coupon.totalUsageLimit !== null && coupon.currentUsage >= coupon.totalUsageLimit) {
      throw new BadRequestException(`Coupon ${code} has been fully redeemed`);
    }
    if (coupon.perCustomerLimit !== null && customerId) {
      const used = await this.prisma.order.count({
        where: { couponId: coupon.id, customerId, status: { not: 'CANCELLED' } },
      });
      if (used >= coupon.perCustomerLimit) {
        throw new BadRequestException(`Coupon ${code} has reached your usage limit`);
      }
    }
    return {
      code: coupon.code,
      name: coupon.name,
      description: coupon.description,
      type: coupon.type,
      discountValue: Number(coupon.discountValue.toString()),
      maxDiscountInPaise: coupon.maxDiscountInPaise,
      minOrderInPaise: coupon.minOrderInPaise,
      validUntil: coupon.validTo.toISOString(),
    };
  }
}
