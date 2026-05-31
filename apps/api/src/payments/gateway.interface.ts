/**
 * Abstract gateway contract — Razorpay and Stripe both implement this.
 * The OrdersModule talks to gateways exclusively through this interface,
 * so swapping providers (or adding more) is a wiring change, not surgery
 * on the OrdersModule.
 */

export interface CreateGatewayOrderInput {
  orderId: string;
  orderNumber: string;
  amountInPaise: number;
  currency: string;
  customerEmail?: string | null;
  customerName?: string | null;
  customerPhone?: string | null;
  notes?: Record<string, string>;
}

export interface CreateGatewayOrderResult {
  gatewayOrderId: string;
  clientSecret: string | null;
  publicKey: string;
  amountInPaise: number;
  currency: string;
}

export interface VerifyPaymentInput {
  gatewayOrderId: string;
  gatewayPaymentId?: string;
  signature: string;
}

export interface RefundInput {
  gatewayPaymentId: string;
  amountInPaise: number;
  reason: string;
  refundId: string;
}

export interface RefundResult {
  gatewayRefundId: string;
  status: 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED';
  rawResponse: unknown;
}

export interface PaymentGateway {
  readonly name: 'RAZORPAY' | 'STRIPE';
  readonly isConfigured: boolean;
  createOrder(input: CreateGatewayOrderInput): Promise<CreateGatewayOrderResult>;
  verifySignature(input: VerifyPaymentInput): Promise<boolean>;
  verifyWebhook(rawBody: string, signatureHeader: string): { event: string; data: unknown };
  refund(input: RefundInput): Promise<RefundResult>;
}
