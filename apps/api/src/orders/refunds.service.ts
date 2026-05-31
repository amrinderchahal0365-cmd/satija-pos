import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { JwtPayload } from '@satija/auth';
import type { PrismaClient } from '@satija/db';
import { PRISMA_CLIENT } from '../prisma/prisma.module';
import { AuditService } from '../audit/audit.service';
import { PAYMENT_GATEWAYS } from '../payments/payments.module';
import type { PaymentGateway } from '../payments/gateway.interface';
import { OrderEventsService } from './order-events.service';

export interface IssueRefundInput {
  paymentId: string;
  amountInPaise: number;
  reason: string;
}

@Injectable()
export class RefundsService {
  constructor(
    @Inject(PRISMA_CLIENT) private readonly prisma: PrismaClient,
    @Inject(PAYMENT_GATEWAYS) private readonly gateways: Map<string, PaymentGateway>,
    private readonly audit: AuditService,
    private readonly events: OrderEventsService,
  ) {}

  async issue(input: IssueRefundInput, user: JwtPayload) {
    const payment = await this.prisma.payment.findUnique({
      where: { id: input.paymentId },
      include: { order: true },
    });
    if (!payment) throw new NotFoundException('Payment not found');
    if (payment.status !== 'CAPTURED' && payment.status !== 'PARTIALLY_REFUNDED') {
      throw new ConflictException('Refunds are only allowed on captured payments');
    }
    const remaining = payment.amountInPaise - payment.refundedAmountInPaise;
    if (input.amountInPaise <= 0 || input.amountInPaise > remaining) {
      throw new BadRequestException(`Refund amount must be between 1 paise and ${remaining}`);
    }

    const refund = await this.prisma.refund.create({
      data: {
        paymentId: payment.id,
        amountInPaise: input.amountInPaise,
        reason: input.reason,
        status: 'PENDING',
        initiatedById: user.sub,
      },
    });

    let gatewayResult: {
      gatewayRefundId: string;
      status: 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED';
      rawResponse: unknown;
    };

    if (payment.gateway && payment.gateway !== 'INTERNAL' && payment.gatewayTransactionId) {
      const gateway = this.gateways.get(payment.gateway);
      if (!gateway) throw new ConflictException(`Gateway ${payment.gateway} is not registered`);
      gatewayResult = await gateway.refund({
        gatewayPaymentId: payment.gatewayTransactionId,
        amountInPaise: input.amountInPaise,
        reason: input.reason,
        refundId: refund.id,
      });
    } else {
      gatewayResult = {
        gatewayRefundId: `internal_${refund.id}`,
        status: 'COMPLETED',
        rawResponse: { method: 'cash' },
      };
    }

    const newRefunded = payment.refundedAmountInPaise + input.amountInPaise;
    const paymentStatus = newRefunded >= payment.amountInPaise ? 'REFUNDED' : 'PARTIALLY_REFUNDED';

    await this.prisma.$transaction([
      this.prisma.refund.update({
        where: { id: refund.id },
        data: {
          gatewayRefundId: gatewayResult.gatewayRefundId,
          gatewayResponseRaw: gatewayResult.rawResponse as never,
          status: gatewayResult.status,
          processedAt: gatewayResult.status === 'COMPLETED' ? new Date() : null,
          approvedById: user.sub,
        },
      }),
      this.prisma.payment.update({
        where: { id: payment.id },
        data: { status: paymentStatus, refundedAmountInPaise: newRefunded },
      }),
      this.prisma.order.update({
        where: { id: payment.orderId },
        data: { status: paymentStatus === 'REFUNDED' ? 'REFUNDED' : payment.order.status },
      }),
    ]);

    void this.audit.log({
      userId: user.sub,
      action: 'order.refunded',
      resource: 'refund',
      resourceId: refund.id,
      metadata: {
        paymentId: payment.id,
        amountInPaise: input.amountInPaise,
        reason: input.reason,
      },
    });
    void this.events.emit('order.refunded', {
      orderId: payment.orderId,
      branchId: payment.order.branchId,
      orderNumber: payment.order.orderNumber,
      data: { paymentId: payment.id, amountInPaise: input.amountInPaise },
    });

    return refund;
  }
}
