import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma, PrismaClient } from '@satija/db';
import { PRISMA_CLIENT } from '../prisma/prisma.module';
import type { PlaceOrderInput } from './orders.types';

export interface PricedLine {
  productId: string;
  productName: string;
  quantity: number;
  unitPriceInPaise: number;
  taxRate: number;
  isTaxInclusive: boolean;
  lineSubtotalInPaise: number;
  lineTaxInPaise: number;
  lineTotalInPaise: number;
  notes: string | null;
  modifiers: Prisma.JsonValue | null;
}

export interface PricedOrder {
  lines: PricedLine[];
  subtotalInPaise: number;
  taxInPaise: number;
  cgstInPaise: number;
  sgstInPaise: number;
  igstInPaise: number;
  discountInPaise: number;
  tipInPaise: number;
  deliveryFeeInPaise: number;
  loyaltyPointsUsed: number;
  totalInPaise: number;
  appliedCouponId: string | null;
}

const LOYALTY_REDEEM_RATE_PAISE_PER_POINT = 100; // 1 point = ₹1 off
const LOYALTY_EARN_RATE_PAISE_PER_POINT = 1000;  // ₹10 spent = 1 point

/**
 * OrderPricingService computes the canonical, server-side price of an
 * order. Client prices are display-only — every paise of subtotal, tax,
 * discount, and total is computed here from current Product records.
 *
 * Tax breakdown:
 *   - Intra-state orders split tax evenly into CGST + SGST.
 *   - Inter-state orders record it as IGST.
 *   For dine-in / takeaway we always treat as intra-state since the
 *   supply happens at the branch's location.
 */
@Injectable()
export class OrderPricingService {
  constructor(@Inject(PRISMA_CLIENT) private readonly prisma: PrismaClient) {}

  async price(input: PlaceOrderInput, customerId: string | null): Promise<PricedOrder> {
    const productIds = input.items.map((i) => i.productId);
    const products = await this.prisma.product.findMany({
      where: {
        id: { in: productIds },
        deletedAt: null,
        isActive: true,
        isAvailable: true,
      },
    });
    const byId = new Map(products.map((p) => [p.id, p]));
    const missing = productIds.filter((id) => !byId.has(id));
    if (missing.length > 0) {
      throw new NotFoundException(`Products unavailable: ${missing.join(', ')}`);
    }

    const lines: PricedLine[] = [];
    for (const item of input.items) {
      const product = byId.get(item.productId)!;
      const unitPrice = product.priceInPaise;
      const taxRate = Number(product.taxRate.toString());
      const lineSubtotal = unitPrice * item.quantity;
      const lineTax = product.isTaxInclusive
        ? lineSubtotal - Math.round((lineSubtotal * 100) / (100 + taxRate))
        : Math.round((lineSubtotal * taxRate) / 100);

      lines.push({
        productId: product.id,
        productName: product.name,
        quantity: item.quantity,
        unitPriceInPaise: unitPrice,
        taxRate,
        isTaxInclusive: product.isTaxInclusive,
        lineSubtotalInPaise: product.isTaxInclusive ? lineSubtotal - lineTax : lineSubtotal,
        lineTaxInPaise: lineTax,
        lineTotalInPaise: product.isTaxInclusive ? lineSubtotal : lineSubtotal + lineTax,
        notes: item.notes ?? null,
        modifiers: (item.modifiers ?? null) as Prisma.JsonValue,
      });
    }

    const subtotal = lines.reduce((s, l) => s + l.lineSubtotalInPaise, 0);
    const tax = lines.reduce((s, l) => s + l.lineTaxInPaise, 0);

    let discount = 0;
    let appliedCouponId: string | null = null;
    if (input.couponCode) {
      const result = await this.applyCoupon(input.couponCode, customerId, subtotal);
      discount = result.discountInPaise;
      appliedCouponId = result.couponId;
    }

    let loyaltyDiscount = 0;
    let pointsUsed = 0;
    if (input.loyaltyPointsToRedeem > 0 && customerId) {
      const customer = await this.prisma.customer.findUnique({
        where: { id: customerId },
        select: { loyaltyPoints: true },
      });
      if (!customer) throw new NotFoundException('Customer not found');
      const usable = Math.min(input.loyaltyPointsToRedeem, customer.loyaltyPoints);
      loyaltyDiscount = usable * LOYALTY_REDEEM_RATE_PAISE_PER_POINT;
      pointsUsed = usable;
    }

    const totalDiscount = Math.min(subtotal + tax, discount + loyaltyDiscount);
    const cgst = Math.floor(tax / 2);
    const sgst = tax - cgst;
    const tip = input.tipInPaise;
    const deliveryFee = input.type === 'DELIVERY' ? this.computeDeliveryFee(subtotal) : 0;
    const total = Math.max(0, subtotal + tax - totalDiscount + tip + deliveryFee);

    return {
      lines,
      subtotalInPaise: subtotal,
      taxInPaise: tax,
      cgstInPaise: cgst,
      sgstInPaise: sgst,
      igstInPaise: 0,
      discountInPaise: totalDiscount,
      tipInPaise: tip,
      deliveryFeeInPaise: deliveryFee,
      loyaltyPointsUsed: pointsUsed,
      totalInPaise: total,
      appliedCouponId,
    };
  }

  pointsEarned(subtotalInPaise: number): number {
    return Math.floor(subtotalInPaise / LOYALTY_EARN_RATE_PAISE_PER_POINT);
  }

  private computeDeliveryFee(subtotalInPaise: number): number {
    if (subtotalInPaise >= 60_000) return 0;
    return 4_000;
  }

  private async applyCoupon(
    code: string,
    customerId: string | null,
    subtotalInPaise: number,
  ): Promise<{ couponId: string; discountInPaise: number }> {
    const coupon = await this.prisma.coupon.findUnique({ where: { code } });
    if (!coupon || !coupon.isActive) throw new BadRequestException(`Coupon ${code} is not valid`);

    const now = new Date();
    if (coupon.validFrom > now || coupon.validTo < now) {
      throw new BadRequestException(`Coupon ${code} is not active right now`);
    }
    if (coupon.totalUsageLimit !== null && coupon.currentUsage >= coupon.totalUsageLimit) {
      throw new BadRequestException(`Coupon ${code} has been fully redeemed`);
    }
    if (subtotalInPaise < coupon.minOrderInPaise) {
      throw new BadRequestException(
        `Coupon ${code} requires a minimum order of ₹${(coupon.minOrderInPaise / 100).toFixed(0)}`,
      );
    }
    if (coupon.perCustomerLimit !== null && customerId) {
      const used = await this.prisma.order.count({
        where: { couponId: coupon.id, customerId, status: { not: 'CANCELLED' } },
      });
      if (used >= coupon.perCustomerLimit) {
        throw new BadRequestException(`Coupon ${code} has reached your usage limit`);
      }
    }

    const discountValue = Number(coupon.discountValue.toString());
    let discount = 0;
    switch (coupon.type) {
      case 'PERCENT':
        discount = Math.round((subtotalInPaise * discountValue) / 100);
        if (coupon.maxDiscountInPaise !== null) discount = Math.min(discount, coupon.maxDiscountInPaise);
        break;
      case 'FLAT':
        discount = Math.min(subtotalInPaise, Math.round(discountValue * 100));
        break;
      case 'FREE_DELIVERY':
      case 'BUY_X_GET_Y':
        discount = 0;
        break;
    }
    return { couponId: coupon.id, discountInPaise: discount };
  }
}
