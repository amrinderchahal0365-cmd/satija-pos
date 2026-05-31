/**
 * Contract tests for the Razorpay gateway — focused on the security-
 * critical surface (signature verification + webhook signature) since
 * the rest is a thin REST wrapper.
 */

import { createHmac } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { RazorpayGateway } from './razorpay.gateway';
import type { AppEnv } from '../config/env';

const env = {
  NODE_ENV: 'test',
  RAZORPAY_KEY_ID: 'rzp_test_key',
  RAZORPAY_KEY_SECRET: 'rzp_test_secret_xxxxxxxxxxxxxxxxxxxx',
  RAZORPAY_WEBHOOK_SECRET: 'rzp_webhook_secret_xxxxxxxxxxxxxxxxxxxx',
} as unknown as AppEnv;

describe('RazorpayGateway.verifySignature', () => {
  it('returns true for a correctly signed (orderId|paymentId)', async () => {
    const gateway = new RazorpayGateway(env);
    const orderId = 'order_test_001';
    const paymentId = 'pay_test_001';
    const signature = createHmac('sha256', env.RAZORPAY_KEY_SECRET!)
      .update(`${orderId}|${paymentId}`)
      .digest('hex');
    const ok = await gateway.verifySignature({
      gatewayOrderId: orderId,
      gatewayPaymentId: paymentId,
      signature,
    });
    expect(ok).toBe(true);
  });

  it('returns false on a bit-flipped signature', async () => {
    const gateway = new RazorpayGateway(env);
    const orderId = 'order_test_002';
    const paymentId = 'pay_test_002';
    const signature = createHmac('sha256', env.RAZORPAY_KEY_SECRET!)
      .update(`${orderId}|${paymentId}`)
      .digest('hex');
    const tampered = signature.slice(0, -1) + (signature.endsWith('a') ? 'b' : 'a');
    const ok = await gateway.verifySignature({
      gatewayOrderId: orderId,
      gatewayPaymentId: paymentId,
      signature: tampered,
    });
    expect(ok).toBe(false);
  });

  it('returns false when paymentId is absent', async () => {
    const gateway = new RazorpayGateway(env);
    const ok = await gateway.verifySignature({
      gatewayOrderId: 'order_test',
      signature: 'whatever',
    });
    expect(ok).toBe(false);
  });
});

describe('RazorpayGateway.verifyWebhook', () => {
  it('parses a correctly signed webhook payload', () => {
    const gateway = new RazorpayGateway(env);
    const body = JSON.stringify({
      event: 'payment.captured',
      payload: { payment: { entity: { id: 'pay_x' } } },
    });
    const sig = createHmac('sha256', env.RAZORPAY_WEBHOOK_SECRET!).update(body).digest('hex');
    const result = gateway.verifyWebhook(body, sig);
    expect(result.event).toBe('payment.captured');
  });

  it('throws on a mismatched signature', () => {
    const gateway = new RazorpayGateway(env);
    const body = '{"event":"payment.captured"}';
    expect(() => gateway.verifyWebhook(body, 'deadbeef')).toThrow();
  });
});
