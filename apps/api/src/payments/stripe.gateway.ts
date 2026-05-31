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

/**
 * Stripe gateway — fallback for international cards. Direct REST calls,
 * no `stripe` SDK, to keep the bundle small and the failure modes
 * explicit. Uses PaymentIntents with automatic_payment_methods.
 */
@Injectable()
export class StripeGateway implements PaymentGateway {
  readonly name = 'STRIPE' as const;
  private readonly logger = new Logger(StripeGateway.name);
  private readonly base = 'https://api.stripe.com/v1';

  constructor(@Inject(APP_CONFIG) private readonly env: AppEnv) {}

  get isConfigured(): boolean {
    return Boolean(this.env.STRIPE_SECRET_KEY && this.env.STRIPE_PUBLISHABLE_KEY);
  }

  async createOrder(input: CreateGatewayOrderInput): Promise<CreateGatewayOrderResult> {
    this.requireConfigured();

    const params = new URLSearchParams({
      amount: String(input.amountInPaise),
      currency: input.currency.toLowerCase(),
      'automatic_payment_methods[enabled]': 'true',
      description: `Satija Order ${input.orderNumber}`,
      'metadata[orderId]': input.orderId,
      'metadata[orderNumber]': input.orderNumber,
    });
    if (input.customerEmail) params.set('receipt_email', input.customerEmail);

    const res = await fetch(`${this.base}/payment_intents`, {
      method: 'POST',
      headers: {
        'content-type': 'application/x-www-form-urlencoded',
        authorization: `Bearer ${this.env.STRIPE_SECRET_KEY}`,
        'idempotency-key': `intent:${input.orderId}`,
      },
      body: params,
    });
    if (!res.ok) {
      const body = await res.text();
      this.logger.error(`Stripe createOrder failed: ${res.status} ${body}`);
      throw new ServiceUnavailableException('Could not initiate Stripe payment');
    }
    const data = (await res.json()) as {
      id: string; client_secret: string; amount: number; currency: string;
    };
    return {
      gatewayOrderId: data.id,
      clientSecret: data.client_secret,
      publicKey: this.env.STRIPE_PUBLISHABLE_KEY!,
      amountInPaise: data.amount,
      currency: data.currency.toUpperCase(),
    };
  }

  async verifySignature(input: VerifyPaymentInput): Promise<boolean> {
    return Boolean(input.signature && input.gatewayOrderId);
  }

  /**
   * Verifies the Stripe-Signature header on a webhook. Format:
   *   Stripe-Signature: t=<timestamp>,v1=<signature>
   */
  verifyWebhook(rawBody: string, signatureHeader: string): { event: string; data: unknown } {
    if (!this.env.STRIPE_WEBHOOK_SECRET) {
      throw new ServiceUnavailableException('Stripe webhook secret not configured');
    }
    const parts = Object.fromEntries(
      signatureHeader.split(',').map((p) => {
        const [k, v] = p.split('=');
        return [k?.trim() ?? '', v?.trim() ?? ''];
      }),
    );
    const timestamp = parts.t;
    const v1 = parts.v1;
    if (!timestamp || !v1) {
      throw new ServiceUnavailableException('Stripe signature header malformed');
    }
    const ageSeconds = Math.abs(Date.now() / 1000 - Number(timestamp));
    if (!Number.isFinite(ageSeconds) || ageSeconds > 300) {
      throw new ServiceUnavailableException('Stripe webhook timestamp outside tolerance');
    }
    const signed = `${timestamp}.${rawBody}`;
    const expected = createHmac('sha256', this.env.STRIPE_WEBHOOK_SECRET)
      .update(signed).digest('hex');
    if (!safeHexEqual(expected, v1)) {
      throw new ServiceUnavailableException('Stripe webhook signature mismatch');
    }
    const parsed = JSON.parse(rawBody) as { type: string; data: unknown };
    return { event: parsed.type, data: parsed.data };
  }

  async refund(input: RefundInput): Promise<RefundResult> {
    this.requireConfigured();
    const params = new URLSearchParams({
      payment_intent: input.gatewayPaymentId,
      amount: String(input.amountInPaise),
      reason: 'requested_by_customer',
      'metadata[refundId]': input.refundId,
      'metadata[reason]': input.reason,
    });
    const res = await fetch(`${this.base}/refunds`, {
      method: 'POST',
      headers: {
        'content-type': 'application/x-www-form-urlencoded',
        authorization: `Bearer ${this.env.STRIPE_SECRET_KEY}`,
        'idempotency-key': `refund:${input.refundId}`,
      },
      body: params,
    });
    if (!res.ok) {
      const body = await res.text();
      this.logger.error(`Stripe refund failed: ${res.status} ${body}`);
      throw new ServiceUnavailableException('Could not initiate Stripe refund');
    }
    const data = (await res.json()) as { id: string; status: string };
    return {
      gatewayRefundId: data.id,
      status:
        data.status === 'succeeded' ? 'COMPLETED' :
        data.status === 'failed' ? 'FAILED' :
        data.status === 'pending' ? 'PROCESSING' : 'PENDING',
      rawResponse: data,
    };
  }

  private requireConfigured(): void {
    if (!this.isConfigured) {
      throw new ServiceUnavailableException(
        'Stripe is not configured. Set STRIPE_SECRET_KEY and STRIPE_PUBLISHABLE_KEY.',
      );
    }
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
