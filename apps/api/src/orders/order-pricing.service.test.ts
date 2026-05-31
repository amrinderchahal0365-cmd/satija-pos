import { describe, expect, it, vi } from 'vitest';
import { OrderPricingService } from './order-pricing.service';

function makePrisma(state: {
  products?: Array<Record<string, unknown>>;
  customer?: Record<string, unknown>;
  coupon?: Record<string, unknown>;
}) {
  return {
    product: { findMany: vi.fn().mockResolvedValue(state.products ?? []) },
    customer: { findUnique: vi.fn().mockResolvedValue(state.customer ?? null) },
    coupon: { findUnique: vi.fn().mockResolvedValue(state.coupon ?? null) },
    order: { count: vi.fn().mockResolvedValue(0) },
  } as never;
}

describe('OrderPricingService.price', () => {
  it('computes subtotal, tax, and total correctly with default 5% GST', async () => {
    const products = [
      {
        id: 'p1', name: 'Onion Corn Pizza', priceInPaise: 12_000,
        taxRate: { toString: () => '5' }, isTaxInclusive: false,
        isActive: true, isAvailable: true, deletedAt: null,
      },
    ];
    const service = new OrderPricingService(makePrisma({ products }));
    const result = await service.price(
      {
        branchId: 'b1', type: 'TAKEAWAY', source: 'WEB',
        items: [{ productId: 'p1', quantity: 2 }],
        loyaltyPointsToRedeem: 0, tipInPaise: 0,
        paymentMethod: 'UPI', preferredGateway: 'RAZORPAY',
      },
      null,
    );
    expect(result.subtotalInPaise).toBe(24_000);
    expect(result.taxInPaise).toBe(1_200);
    expect(result.totalInPaise).toBe(25_200);
    expect(result.cgstInPaise + result.sgstInPaise).toBe(result.taxInPaise);
  });

  it('handles tax-inclusive products without double-charging', async () => {
    const products = [
      {
        id: 'p1', name: 'Pastry', priceInPaise: 2_500,
        taxRate: { toString: () => '5' }, isTaxInclusive: true,
        isActive: true, isAvailable: true, deletedAt: null,
      },
    ];
    const service = new OrderPricingService(makePrisma({ products }));
    const result = await service.price(
      {
        branchId: 'b1', type: 'TAKEAWAY', source: 'WEB',
        items: [{ productId: 'p1', quantity: 4 }],
        loyaltyPointsToRedeem: 0, tipInPaise: 0,
        paymentMethod: 'UPI', preferredGateway: 'RAZORPAY',
      },
      null,
    );
    expect(result.totalInPaise).toBe(10_000);
    expect(result.taxInPaise).toBe(476);
    expect(result.subtotalInPaise).toBe(9_524);
  });

  it('applies a 10% coupon capped by maxDiscountInPaise', async () => {
    const products = [
      {
        id: 'p1', name: 'Combo', priceInPaise: 50_000,
        taxRate: { toString: () => '5' }, isTaxInclusive: false,
        isActive: true, isAvailable: true, deletedAt: null,
      },
    ];
    const coupon = {
      id: 'c1', code: 'SAVE10', isActive: true,
      validFrom: new Date(Date.now() - 1000),
      validTo: new Date(Date.now() + 1000),
      type: 'PERCENT',
      discountValue: { toString: () => '10' },
      maxDiscountInPaise: 3_000, minOrderInPaise: 0,
      totalUsageLimit: null, perCustomerLimit: null, currentUsage: 0,
    };
    const service = new OrderPricingService(makePrisma({ products, coupon }));
    const result = await service.price(
      {
        branchId: 'b1', type: 'TAKEAWAY', source: 'WEB',
        items: [{ productId: 'p1', quantity: 1 }],
        couponCode: 'SAVE10', loyaltyPointsToRedeem: 0, tipInPaise: 0,
        paymentMethod: 'UPI', preferredGateway: 'RAZORPAY',
      },
      null,
    );
    expect(result.discountInPaise).toBe(3_000);
    expect(result.appliedCouponId).toBe('c1');
    expect(result.totalInPaise).toBe(50_000 + 2_500 - 3_000);
  });

  it('redeems loyalty points up to the customer balance', async () => {
    const products = [
      {
        id: 'p1', name: 'Burger', priceInPaise: 15_000,
        taxRate: { toString: () => '5' }, isTaxInclusive: false,
        isActive: true, isAvailable: true, deletedAt: null,
      },
    ];
    const customer = { loyaltyPoints: 50 };
    const service = new OrderPricingService(makePrisma({ products, customer }));
    const result = await service.price(
      {
        branchId: 'b1', type: 'DINE_IN', source: 'WEB',
        items: [{ productId: 'p1', quantity: 1 }],
        loyaltyPointsToRedeem: 100, tipInPaise: 0,
        paymentMethod: 'UPI', preferredGateway: 'RAZORPAY',
      },
      'cust_1',
    );
    expect(result.loyaltyPointsUsed).toBe(50);
    expect(result.discountInPaise).toBe(5_000);
  });

  it('rejects unknown product ids', async () => {
    const service = new OrderPricingService(makePrisma({ products: [] }));
    await expect(
      service.price(
        {
          branchId: 'b1', type: 'TAKEAWAY', source: 'WEB',
          items: [{ productId: 'unknown', quantity: 1 }],
          loyaltyPointsToRedeem: 0, tipInPaise: 0,
          paymentMethod: 'UPI', preferredGateway: 'RAZORPAY',
        },
        null,
      ),
    ).rejects.toThrow(/Products unavailable/);
  });
});
