/**
 * Order placement value objects. Kept in their own file so the controller,
 * service, and worker can import without circular dependencies.
 */

import { z } from 'zod';
import { cuidSchema } from '@satija/types';

const orderItemInput = z.object({
  productId: cuidSchema,
  quantity: z.coerce.number().int().min(1).max(99),
  modifiers: z.record(z.unknown()).optional(),
  notes: z.string().max(280).optional(),
});

export const placeOrderSchema = z.object({
  branchId: cuidSchema,
  type: z.enum(['DINE_IN', 'TAKEAWAY', 'DELIVERY']),
  source: z.enum(['POS', 'WEB', 'MOBILE_APP', 'QR_TABLE', 'PHONE', 'THIRD_PARTY']).default('WEB'),
  items: z.array(orderItemInput).min(1).max(50),
  couponCode: z.string().trim().toUpperCase().min(2).max(40).optional(),
  loyaltyPointsToRedeem: z.coerce.number().int().min(0).default(0),
  tipInPaise: z.coerce.number().int().min(0).max(1_000_000).default(0),
  tableNumber: z.string().max(20).optional(),
  guestName: z.string().min(2).max(120).optional(),
  guestPhone: z.string().regex(/^\+?[0-9\s-]{7,20}$/).optional(),
  notes: z.string().max(2000).optional(),
  deliveryAddressId: cuidSchema.optional(),
  paymentMethod: z.enum(['CASH', 'UPI', 'CARD', 'WALLET', 'NET_BANKING']).default('UPI'),
  preferredGateway: z.enum(['RAZORPAY', 'STRIPE']).default('RAZORPAY'),
});
export type PlaceOrderInput = z.infer<typeof placeOrderSchema>;

export const cancelOrderSchema = z.object({
  reason: z.string().min(2).max(280),
});
export type CancelOrderInput = z.infer<typeof cancelOrderSchema>;

export const listOrdersSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  status: z.enum(['PENDING', 'CONFIRMED', 'IN_PROGRESS', 'READY', 'COMPLETED', 'CANCELLED', 'REFUNDED']).optional(),
  branchId: cuidSchema.optional(),
  customerId: cuidSchema.optional(),
  fromDate: z.string().datetime().optional(),
  toDate: z.string().datetime().optional(),
});
export type ListOrdersQuery = z.infer<typeof listOrdersSchema>;

export interface OrderItemResponse {
  id: string;
  productId: string;
  productName: string;
  quantity: number;
  productPriceInPaise: number;
  productTaxRate: number;
  lineSubtotalInPaise: number;
  lineTaxInPaise: number;
  lineTotalInPaise: number;
  notes: string | null;
}

export interface OrderResponse {
  id: string;
  orderNumber: string;
  branchId: string;
  customerId: string | null;
  type: 'DINE_IN' | 'TAKEAWAY' | 'DELIVERY';
  source: 'POS' | 'WEB' | 'MOBILE_APP' | 'QR_TABLE' | 'PHONE' | 'THIRD_PARTY';
  status: 'PENDING' | 'CONFIRMED' | 'IN_PROGRESS' | 'READY' | 'COMPLETED' | 'CANCELLED' | 'REFUNDED';
  kitchenStatus: 'QUEUED' | 'PREPARING' | 'READY' | 'SERVED';
  tableNumber: string | null;
  items: OrderItemResponse[];
  subtotalInPaise: number;
  taxInPaise: number;
  discountInPaise: number;
  tipInPaise: number;
  deliveryFeeInPaise: number;
  totalInPaise: number;
  loyaltyPointsUsed: number;
  loyaltyPointsEarned: number;
  invoiceNumber: string | null;
  cgstInPaise: number;
  sgstInPaise: number;
  igstInPaise: number;
  payments: PaymentSummary[];
  estimatedReadyAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PaymentSummary {
  id: string;
  method: string;
  status: string;
  amountInPaise: number;
  gateway: string | null;
  gatewayOrderId: string | null;
  capturedAt: string | null;
}

export interface PlaceOrderResult {
  order: OrderResponse;
  payment: {
    id: string;
    gateway: 'RAZORPAY' | 'STRIPE' | 'INTERNAL';
    gatewayOrderId: string | null;
    publicKey: string | null;
    clientSecret: string | null;
    amountInPaise: number;
    currency: string;
  };
}
