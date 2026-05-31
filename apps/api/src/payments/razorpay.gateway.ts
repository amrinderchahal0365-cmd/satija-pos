import { Inject, Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { APP_CONFIG } from '../config/config.module';
import type { AppEnv } from '../config/env';
import type {
  CreateGatewayOrderInput,
  CreateGatewayOrderResult,
  PaymentGateway,
  RefundInput,
  RefundResult,
  VerifyPaymentInput,
} from './gateway.interface';

interface RazorpayOrderResponse {
  id: string;
  amount: number;
  currency: string;
  receipt: string;
  status: string;
}

interface RazorpayRefundResponse {
  id: string;
  status: 'pending' | 'processed' | 'failed';
  amount: number;
}

/**
 * Razorpay gateway — primary for the Indian market.
 *
 * Uses Razorpay's REST API directly so the bundle stays lean and the
 * failure modes are obvious. Auth is HTTP Basic with key_id:key_secret.
 * Signature verification is HMAC-SHA256 of `orderId|paymentId` compared
 * in constant time. Webhook verification is HMAC-SHA256 of the raw body.
 */
@Injectable()
export class RazorpayGateway implements PaymentGateway {
  readonly name = 'RAZORPAY' as const;
  private readonly logger = new Logger(RazorpayGateway.name);
  private readonly base = 'https://api.razorpay.com/v1';

  constructor(@Inject(APP_CONFIG) private readonly env: AppEnv) {}

  get isConfigured(): boolean {
    return Boolean(this.env.RAZORPAY_KEY_ID && this.env.RAZORPAY_KEY_SECRET);
  }

  async createOrder(input: CreateGatewayOrderInput): Promise<CreateGatewayOrderResult> {
    this.requireConfigured();
    const res = await fetch(`${this.base}/orders`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: this.basicAuth() },
      body: JSON.stringify({
        amount: input.amountInPaise,
        currency: input.currency,
        receipt: input.orderNumber.slice(0, 40),
        notes: { internalOrderId: input.orderId, ...(input.notes ?? {}) },
        payment_capture: 1,
      }),
    });
    if (!res.ok) {
      const body = await res.text();
      this.logger.error(`Razorpay createOrder failed: ${res.status} ${body}`);
      throw new ServiceUnavailableException('Could not initiate Razorpay payment');
    }
    const data = (await res.json()) as RazorpayOrderResponse;
    return {
      gatewayOrderId: data.id,
      clientSecret: null,
      publicKey: this.env.RAZORPAY_KEY_ID!,
      amountInPaise: data.amount,
      currency: data.currency,
    };
  }

  async verifySignature(input: VerifyPaymentInput): Promise<boolean> {
    this.requireConfigured();
    if (!input.gatewayPaymentId) return false;
    const expected = createHmac('sha256', this.env.RAZORPAY_KEY_SECRET!)
      .update(`${input.gatewayOrderId}|${input.gatewayPaymentId}`)
      .digest('hex');
    return safeHexEqual(expected, input.signature);
  }

  verifyWebhook(rawBody: string, signatureHeader: string): { event: string; data: unknown } {
    if (!this.env.RAZORPAY_WEBHOOK_SECRET) {
      throw new ServiceUnavailableException('Razorpay webhook secret not configured');
    }
    const expected = createHmac('sha256', this.env.RAZORPAY_WEBHOOK_SECRET)
      .update(rawBody)
      .digest('hex');
    if (!safeHexEqual(expected, signatureHeader)) {
      throw new ServiceUnavailableException('Razorpay webhook signature mismatch');
    }
    const parsed = JSON.parse(rawBody) as { event: string; payload: unknown };
    return { event: parsed.event, data: parsed.payload };
  }

  async refund(input: RefundInput): Promise<RefundResult> {
    this.requireConfigured();
    const res = await fetch(
      `${this.base}/payments/${encodeURIComponent(input.gatewayPaymentId)}/refund`,
      {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: this.basicAuth() },
        body: JSON.stringify({
          amount: input.amountInPaise,
          notes: { reason: input.reason, refundId: input.refundId },
          speed: 'normal',
        }),
      },
    );
    if (!res.ok) {
      const body = await res.text();
      this.logger.error(`Razorpay refund failed: ${res.status} ${body}`);
      throw new ServiceUnavailableException('Could not initiate refund');
    }
    const data = (await res.json()) as RazorpayRefundResponse;
    return {
      gatewayRefundId: data.id,
      status:
        data.status === 'processed' ? 'COMPLETED' :
        data.status === 'failed' ? 'FAILED' : 'PROCESSING',
      rawResponse: data,
    };
  }

  private requireConfigured(): void {
    if (!this.isConfigured) {
      throw new ServiceUnavailableException(
        'Razorpay is not configured. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET.',
      );
    }
  }

  private basicAuth(): string {
    const token = Buffer.from(`${this.env.RAZORPAY_KEY_ID}:${this.env.RAZORPAY_KEY_SECRET}`).toString('base64');
    return `Basic ${token}`;
  }
}

function safeHexEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  try {
    return timingSafeEqual(Buffer.from(a, 'hex'), Buffer.from(b, 'hex'));
  } catch {
    return false;
  }
}
