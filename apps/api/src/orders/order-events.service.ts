import { Inject, Injectable, Logger } from '@nestjs/common';
import type { PrismaClient } from '@satija/db';
import { PRISMA_CLIENT } from '../prisma/prisma.module';

export type OrderEvent =
  | 'order.created'
  | 'order.confirmed'
  | 'order.kitchen_status_changed'
  | 'order.ready'
  | 'order.completed'
  | 'order.cancelled'
  | 'order.refunded';

/**
 * Emits domain events using Postgres `LISTEN/NOTIFY` so every API
 * instance — and the Phase 6 KDS WebSocket gateway — receives them
 * with no extra broker. The channel is fixed; payloads are JSON.
 */
@Injectable()
export class OrderEventsService {
  private readonly logger = new Logger(OrderEventsService.name);
  private readonly channel = 'satija_order_events';

  constructor(@Inject(PRISMA_CLIENT) private readonly prisma: PrismaClient) {}

  async emit(
    event: OrderEvent,
    payload: { orderId: string; branchId: string; orderNumber: string; data?: Record<string, unknown> },
  ): Promise<void> {
    const message = JSON.stringify({
      event,
      orderId: payload.orderId,
      branchId: payload.branchId,
      orderNumber: payload.orderNumber,
      data: payload.data ?? {},
      ts: new Date().toISOString(),
    });
    try {
      await this.prisma.$executeRaw`SELECT pg_notify(${this.channel}, ${message})`;
    } catch (err) {
      this.logger.warn(`Failed to emit ${event} for ${payload.orderId}: ${(err as Error).message}`);
    }
  }
}
