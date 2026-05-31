import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { PrismaClient } from '@satija/db';
import { PRISMA_CLIENT } from '../prisma/prisma.module';
import { PAYMENT_GATEWAYS } from './payments.module';
import type { PaymentGateway } from './gateway.interface';
import { AuditService } from '../audit/audit.service';

interface CreatePaymentForOrderInput {
  orderId: string;
  amountInPaise: number;
  currency: string;
  preferredGateway: 'RAZORPAY' | 'STRIPE';
  customerEmail?: string | null;
  customerName?: string | null;
  customerPhone?: string | null;
}

@Injectable()
export class PaymentsService {
  constructor(
    @Inject(PRISMA_CLIENT) private readonly prisma: PrismaClient,
    @Inject(PAYMENT_GATEWAYS) private readonly gateways: Map<string, PaymentGateway>,
    private readonly audit: AuditService,
  ) {}

  /**
   * Picks a configured gateway (preferred first, fallback to the other).
   * Returns null if neither is configured — caller decides how to handle
   * (CASH/COMPLIMENTARY orders work without a gateway).
   */
  pickGateway(preferred: 'RAZORPAY' | 'STRIPE'): PaymentGateway | null {
    const first = this.gateways.get(preferred);
    if (first?.isConfigured) return first;
    for (const g of this.gateways.values()) {
      if (g.isConfigured) return g;
    }
    return null;
  }

  /**
   * Create a Payment row + provider order for an existing internal Order.
   * Idempotent on `(orderId, status=PENDING)` — repeated calls return the
   * existing pending payment instead of charging twice.
   */
  async createForOrder(input: CreatePaymentForOrderInput, order: { orderNumber: string }) {
    const existingPending = await this.prisma.payment.findFirst({
      where: { orderId: input.orderId, status: 'PENDING' },
    });
    if (existingPending) return existingPending;

    const gateway = this.pickGateway(input.preferredGateway);
    if (!gateway) {
      return this.prisma.payment.create({
        data: {
          orderId: input.orderId,
          method: 'CASH',
          status: 'PENDING',
          amountInPaise: input.amountInPaise,
          gateway: 'INTERNAL',
        },
      });
    }

    const created = await gateway.createOrder({
      orderId: input.orderId,
      orderNumber: order.orderNumber,
      amountInPaise: input.amountInPaise,
      currency: input.currency,
      customerEmail: input.customerEmail,
      customerName: input.customerName,
      customerPhone: input.customerPhone,
    });

    return this.prisma.payment.create({
      data: {
        orderId: input.orderId,
        method: gateway.name === 'RAZORPAY' ? 'UPI' : 'CARD',
        status: 'PENDING',
        amountInPaise: created.amountInPaise,
        gateway: gateway.name,
        gatewayOrderId: created.gatewayOrderId,
        metadata: {
          clientSecret: created.clientSecret,
          publicKey: created.publicKey,
        } as never,
      },
    });
  }

  /**
   * Capture a Razorpay payment after the client-side handler returns.
   * Verifies the HMAC signature server-side before flipping status.
   */
  async captureRazorpay(input: {
    razorpayOrderId: string;
    razorpayPaymentId: string;
    razorpaySignature: string;
  }): Promise<{ paymentId: string; orderId: string }> {
    const gateway = this.gateways.get('RAZORPAY');
    if (!gateway) throw new BadRequestException('Razorpay gateway not registered');
    const valid = await gateway.verifySignature({
      gatewayOrderId: input.razorpayOrderId,
      gatewayPaymentId: input.razorpayPaymentId,
      signature: input.razorpaySignature,
    });
    if (!valid) {
      throw new BadRequestException('Razorpay signature verification failed');
    }

    const payment = await this.prisma.payment.findFirst({
      where: { gatewayOrderId: input.razorpayOrderId },
    });
    if (!payment) throw new NotFoundException('Payment not found');
    if (payment.status === 'CAPTURED') {
      return { paymentId: payment.id, orderId: payment.orderId };
    }

    await this.prisma.$transaction([
      this.prisma.payment.update({
        where: { id: payment.id },
        data: {
          status: 'CAPTURED',
          gatewayTransactionId: input.razorpayPaymentId,
          gatewaySignature: input.razorpaySignature,
          capturedAt: new Date(),
        },
      }),
      this.prisma.order.update({
        where: { id: payment.orderId },
        data: { status: 'CONFIRMED' },
      }),
    ]);

    void this.audit.log({
      action: 'payment.captured',
      resource: 'payment',
      resourceId: payment.id,
      metadata: { gateway: 'RAZORPAY', orderId: payment.orderId },
    });

    return { paymentId: payment.id, orderId: payment.orderId };
  }
}
