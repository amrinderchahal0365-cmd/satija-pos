import {
  BadRequestException,
  Controller,
  HttpCode,
  HttpStatus,
  Inject,
  Logger,
  Post,
  Req,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { FastifyRequest } from 'fastify';
import type { PrismaClient } from '@satija/db';
import { Public } from '../common/decorators/public.decorator';
import { PRISMA_CLIENT } from '../prisma/prisma.module';
import { RazorpayGateway } from '../payments/razorpay.gateway';
import { StripeGateway } from '../payments/stripe.gateway';
import { OrderEventsService } from '../orders/order-events.service';
import { AuditService } from '../audit/audit.service';

interface RazorpayPaymentEntity {
  id: string;
  order_id: string;
  status: string;
  amount: number;
}

interface StripePaymentIntentEntity {
  id: string;
  status: string;
  amount: number;
}

/**
 * Webhook handlers — public endpoints, but only act on payloads that
 * carry a valid provider signature. Idempotent: replaying a webhook is
 * safe because we look up the Payment by its gateway id and skip if
 * already captured.
 *
 * The provider signs the canonical JSON body. Fastify's default JSON
 * parser doesn't expose the raw bytes, so for absolute production
 * safety configure a raw-body parser scoped to /webhooks/* and read
 * `req.rawBody`. Re-stringification works for both providers because
 * we do not mutate the parsed body before signing.
 */
@ApiTags('webhooks')
@Controller('webhooks')
export class WebhooksController {
  private readonly logger = new Logger(WebhooksController.name);

  constructor(
    @Inject(PRISMA_CLIENT) private readonly prisma: PrismaClient,
    private readonly razorpay: RazorpayGateway,
    private readonly stripe: StripeGateway,
    private readonly events: OrderEventsService,
    private readonly audit: AuditService,
  ) {}

  @Public()
  @Post('razorpay')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Razorpay payment webhook' })
  async razorpayWebhook(@Req() req: FastifyRequest): Promise<{ received: true }> {
    const signature = req.headers['x-razorpay-signature'];
    if (typeof signature !== 'string') {
      throw new BadRequestException('Missing X-Razorpay-Signature header');
    }
    const rawBody = this.rawBodyOf(req);
    const { event, data } = this.razorpay.verifyWebhook(rawBody, signature);
    const payload = data as { payment?: { entity: RazorpayPaymentEntity } };
    const entity = payload.payment?.entity;
    if (!entity) {
      this.logger.debug(`Razorpay webhook ${event} ignored (no payment entity)`);
      return { received: true };
    }
    switch (event) {
      case 'payment.authorized':
      case 'payment.captured':
        await this.markCaptured('RAZORPAY', entity.order_id, entity.id, entity);
        break;
      case 'payment.failed':
        await this.markFailed('RAZORPAY', entity.order_id, entity.id, entity);
        break;
      default:
        this.logger.debug(`Razorpay webhook ${event} no-op`);
    }
    return { received: true };
  }

  @Public()
  @Post('stripe')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Stripe payment webhook' })
  async stripeWebhook(@Req() req: FastifyRequest): Promise<{ received: true }> {
    const signature = req.headers['stripe-signature'];
    if (typeof signature !== 'string') {
      throw new BadRequestException('Missing Stripe-Signature header');
    }
    const rawBody = this.rawBodyOf(req);
    const { event, data } = this.stripe.verifyWebhook(rawBody, signature);
    const intent = (data as { object?: StripePaymentIntentEntity }).object;
    if (!intent) {
      this.logger.debug(`Stripe webhook ${event} ignored (no payment_intent)`);
      return { received: true };
    }
    switch (event) {
      case 'payment_intent.succeeded':
        await this.markCaptured('STRIPE', intent.id, intent.id, intent);
        break;
      case 'payment_intent.payment_failed':
        await this.markFailed('STRIPE', intent.id, intent.id, intent);
        break;
      default:
        this.logger.debug(`Stripe webhook ${event} no-op`);
    }
    return { received: true };
  }

  // -----------------------------------------------------------

  private async markCaptured(
    gateway: 'RAZORPAY' | 'STRIPE',
    gatewayOrderId: string,
    gatewayPaymentId: string,
    raw: unknown,
  ): Promise<void> {
    const payment = await this.prisma.payment.findFirst({
      where: { gateway, gatewayOrderId },
      include: { order: true },
    });
    if (!payment) {
      this.logger.warn(`Webhook ${gateway} captured for unknown gateway order ${gatewayOrderId}`);
      return;
    }
    if (payment.status === 'CAPTURED') return;

    await this.prisma.$transaction([
      this.prisma.payment.update({
        where: { id: payment.id },
        data: {
          status: 'CAPTURED',
          gatewayTransactionId: gatewayPaymentId,
          capturedAt: new Date(),
          gatewayResponseRaw: raw as never,
        },
      }),
      this.prisma.order.update({
        where: { id: payment.orderId },
        data: { status: 'CONFIRMED' },
      }),
    ]);
    void this.audit.log({
      action: 'payment.webhook_captured',
      resource: 'payment',
      resourceId: payment.id,
      metadata: { gateway, gatewayPaymentId },
    });
    void this.events.emit('order.confirmed', {
      orderId: payment.orderId,
      branchId: payment.order.branchId,
      orderNumber: payment.order.orderNumber,
    });
  }

  private async markFailed(
    gateway: 'RAZORPAY' | 'STRIPE',
    gatewayOrderId: string,
    gatewayPaymentId: string,
    raw: unknown,
  ): Promise<void> {
    const payment = await this.prisma.payment.findFirst({ where: { gateway, gatewayOrderId } });
    if (!payment) return;
    if (payment.status === 'CAPTURED' || payment.status === 'FAILED') return;
    await this.prisma.payment.update({
      where: { id: payment.id },
      data: {
        status: 'FAILED',
        gatewayTransactionId: gatewayPaymentId,
        failedAt: new Date(),
        gatewayResponseRaw: raw as never,
      },
    });
    void this.audit.log({
      action: 'payment.webhook_failed',
      resource: 'payment',
      resourceId: payment.id,
      metadata: { gateway, gatewayPaymentId },
    });
  }

  private rawBodyOf(req: FastifyRequest): string {
    if (typeof (req as FastifyRequest & { rawBody?: string }).rawBody === 'string') {
      return (req as FastifyRequest & { rawBody?: string }).rawBody as string;
    }
    return JSON.stringify(req.body ?? {});
  }
}
