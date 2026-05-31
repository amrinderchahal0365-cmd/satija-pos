import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { JwtPayload } from '@satija/auth';
import type { PrismaClient } from '@satija/db';
import { PRISMA_CLIENT } from '../prisma/prisma.module';
import { AuditService } from '../audit/audit.service';
import { PaymentsService } from '../payments/payments.service';
import { OrderEventsService } from './order-events.service';
import { OrderNumberService } from './order-number.service';
import { OrderPricingService } from './order-pricing.service';
import type {
  CancelOrderInput,
  ListOrdersQuery,
  OrderResponse,
  PlaceOrderInput,
  PlaceOrderResult,
} from './orders.types';

const ORDER_INCLUDE = {
  items: true,
  payments: true,
  branch: { select: { id: true, slug: true, name: true, gstNumber: true, currency: true } },
  customer: { select: { id: true, name: true, email: true, phone: true } },
} as const;

@Injectable()
export class OrdersService {
  constructor(
    @Inject(PRISMA_CLIENT) private readonly prisma: PrismaClient,
    private readonly pricing: OrderPricingService,
    private readonly numbers: OrderNumberService,
    private readonly events: OrderEventsService,
    private readonly payments: PaymentsService,
    private readonly audit: AuditService,
  ) {}

  // -------------------------------------------------------------------------
  //  Place
  // -------------------------------------------------------------------------

  async place(
    input: PlaceOrderInput,
    user: JwtPayload | null,
    idempotencyKey?: string,
  ): Promise<PlaceOrderResult> {
    if (idempotencyKey) {
      const existing = await this.prisma.order.findUnique({
        where: { idempotencyKey },
        include: ORDER_INCLUDE,
      });
      if (existing) {
        const payment = existing.payments.find((p) => p.status === 'PENDING') ?? existing.payments[0];
        if (!payment) {
          throw new ConflictException('Idempotent retry but no payment record exists');
        }
        return {
          order: this.mapOrder(existing),
          payment: {
            id: payment.id,
            gateway: (payment.gateway ?? 'INTERNAL') as 'RAZORPAY' | 'STRIPE' | 'INTERNAL',
            gatewayOrderId: payment.gatewayOrderId,
            publicKey: this.extractMeta(payment.metadata, 'publicKey'),
            clientSecret: this.extractMeta(payment.metadata, 'clientSecret'),
            amountInPaise: payment.amountInPaise,
            currency: existing.branch.currency,
          },
        };
      }
    }

    const branch = await this.prisma.branch.findUnique({ where: { id: input.branchId } });
    if (!branch || !branch.isActive) throw new NotFoundException('Branch not found');

    let customerId: string | null = null;
    if (user?.sub) {
      const customer = await this.prisma.customer.findFirst({
        where: { userId: user.sub },
        select: { id: true },
      });
      customerId = customer?.id ?? null;
    }
    if (!customerId && (!input.guestName || !input.guestPhone)) {
      throw new BadRequestException('Guest checkouts require name and phone');
    }

    // 1. Server-side re-pricing — defends against client tampering
    const priced = await this.pricing.price(input, customerId);
    if (priced.totalInPaise <= 0) {
      throw new BadRequestException('Order total must be positive');
    }

    // 2. Allocate number, write order + items + loyalty in a single transaction
    const orderNumber = await this.numbers.allocateOrderNumber(branch.slug);

    const created = await this.prisma.$transaction(async (tx) => {
      const order = await tx.order.create({
        data: {
          orderNumber,
          branchId: branch.id,
          customerId,
          guestName: !customerId ? input.guestName ?? null : null,
          guestPhone: !customerId ? input.guestPhone ?? null : null,
          type: input.type,
          source: input.source,
          status: 'PENDING',
          kitchenStatus: 'QUEUED',
          tableNumber: input.tableNumber ?? null,
          subtotalInPaise: priced.subtotalInPaise,
          taxInPaise: priced.taxInPaise,
          discountInPaise: priced.discountInPaise,
          tipInPaise: priced.tipInPaise,
          deliveryFeeInPaise: priced.deliveryFeeInPaise,
          totalInPaise: priced.totalInPaise,
          couponId: priced.appliedCouponId,
          loyaltyPointsUsed: priced.loyaltyPointsUsed,
          loyaltyPointsEarned: this.pricing.pointsEarned(priced.subtotalInPaise),
          branchGstNumber: branch.gstNumber,
          notes: input.notes ?? null,
          idempotencyKey: idempotencyKey ?? null,
          metadata: {
            cgstInPaise: priced.cgstInPaise,
            sgstInPaise: priced.sgstInPaise,
            igstInPaise: priced.igstInPaise,
          } as never,
          items: {
            create: priced.lines.map((line) => ({
              productId: line.productId,
              productName: line.productName,
              productPriceInPaise: line.unitPriceInPaise,
              productTaxRate: line.taxRate,
              quantity: line.quantity,
              modifiers: line.modifiers as never,
              notes: line.notes,
              lineSubtotalInPaise: line.lineSubtotalInPaise,
              lineTaxInPaise: line.lineTaxInPaise,
              lineTotalInPaise: line.lineTotalInPaise,
            })),
          },
        },
      });

      if (priced.appliedCouponId) {
        await tx.coupon.update({
          where: { id: priced.appliedCouponId },
          data: { currentUsage: { increment: 1 } },
        });
      }

      if (customerId && priced.loyaltyPointsUsed > 0) {
        await tx.customer.update({
          where: { id: customerId },
          data: { loyaltyPoints: { decrement: priced.loyaltyPointsUsed } },
        });
        await tx.loyaltyTransaction.create({
          data: {
            customerId,
            type: 'REDEEMED',
            points: -priced.loyaltyPointsUsed,
            reason: `Redeemed against order ${orderNumber}`,
            reference: order.id,
          },
        });
      }
      return order;
    });

    // 3. Create payment intent (network call — outside the DB transaction)
    const customer = customerId
      ? await this.prisma.customer.findUnique({
          where: { id: customerId },
          select: { name: true, email: true, phone: true },
        })
      : null;
    const payment = await this.payments.createForOrder(
      {
        orderId: created.id,
        amountInPaise: priced.totalInPaise,
        currency: branch.currency,
        preferredGateway: input.preferredGateway,
        customerEmail: customer?.email ?? null,
        customerName: customer?.name ?? input.guestName ?? null,
        customerPhone: customer?.phone ?? input.guestPhone ?? null,
      },
      { orderNumber },
    );

    void this.audit.log({
      userId: user?.sub ?? null,
      action: 'order.placed',
      resource: 'order',
      resourceId: created.id,
      metadata: { totalInPaise: priced.totalInPaise, source: input.source },
    });
    void this.events.emit('order.created', {
      orderId: created.id,
      branchId: branch.id,
      orderNumber,
      data: { totalInPaise: priced.totalInPaise, type: input.type },
    });

    const full = await this.prisma.order.findUniqueOrThrow({
      where: { id: created.id },
      include: ORDER_INCLUDE,
    });

    return {
      order: this.mapOrder(full),
      payment: {
        id: payment.id,
        gateway: (payment.gateway ?? 'INTERNAL') as 'RAZORPAY' | 'STRIPE' | 'INTERNAL',
        gatewayOrderId: payment.gatewayOrderId,
        publicKey: this.extractMeta(payment.metadata, 'publicKey'),
        clientSecret: this.extractMeta(payment.metadata, 'clientSecret'),
        amountInPaise: payment.amountInPaise,
        currency: branch.currency,
      },
    };
  }

  // -------------------------------------------------------------------------
  //  Read
  // -------------------------------------------------------------------------

  async findById(id: string, user: JwtPayload | null): Promise<OrderResponse> {
    const order = await this.prisma.order.findUnique({ where: { id }, include: ORDER_INCLUDE });
    if (!order) throw new NotFoundException('Order not found');
    await this.assertCanRead(order, user);
    return this.mapOrder(order);
  }

  async findByNumber(orderNumber: string, user: JwtPayload | null): Promise<OrderResponse> {
    const order = await this.prisma.order.findUnique({
      where: { orderNumber },
      include: ORDER_INCLUDE,
    });
    if (!order) throw new NotFoundException('Order not found');
    await this.assertCanRead(order, user);
    return this.mapOrder(order);
  }

  async list(query: ListOrdersQuery, user: JwtPayload | null) {
    const { page, pageSize, status, branchId, customerId, fromDate, toDate } = query;

    let scopedCustomerId = customerId ?? null;
    if (user && user.role === 'CUSTOMER') {
      const c = await this.prisma.customer.findFirst({
        where: { userId: user.sub },
        select: { id: true },
      });
      scopedCustomerId = c?.id ?? '__none__';
    }

    const where = {
      ...(status ? { status } : {}),
      ...(branchId ? { branchId } : {}),
      ...(scopedCustomerId ? { customerId: scopedCustomerId } : {}),
      ...(fromDate || toDate
        ? {
            createdAt: {
              ...(fromDate ? { gte: new Date(fromDate) } : {}),
              ...(toDate ? { lte: new Date(toDate) } : {}),
            },
          }
        : {}),
    };

    const [totalCount, items] = await this.prisma.$transaction([
      this.prisma.order.count({ where }),
      this.prisma.order.findMany({
        where,
        include: ORDER_INCLUDE,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);

    return {
      data: items.map((o) => this.mapOrder(o)),
      pagination: {
        page,
        pageSize,
        totalCount,
        totalPages: Math.max(1, Math.ceil(totalCount / pageSize)),
      },
    };
  }

  // -------------------------------------------------------------------------
  //  Cancel
  // -------------------------------------------------------------------------

  async cancel(id: string, input: CancelOrderInput, user: JwtPayload): Promise<OrderResponse> {
    const order = await this.prisma.order.findUnique({ where: { id }, include: ORDER_INCLUDE });
    if (!order) throw new NotFoundException('Order not found');
    await this.assertCanRead(order, user);

    if (['COMPLETED', 'CANCELLED', 'REFUNDED'].includes(order.status)) {
      throw new ConflictException(`Order is already ${order.status}`);
    }

    if (user.role === 'CUSTOMER') {
      const ageMinutes = (Date.now() - order.createdAt.getTime()) / 60_000;
      if (ageMinutes > 5) throw new ForbiddenException('Cancellation window has expired');
      if (order.kitchenStatus !== 'QUEUED') {
        throw new ForbiddenException('Order is already in the kitchen');
      }
    }

    const cancelled = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.order.update({
        where: { id },
        data: {
          status: 'CANCELLED',
          cancelledAt: new Date(),
          cancellationReason: input.reason,
        },
      });
      if (order.customerId && order.loyaltyPointsUsed > 0) {
        await tx.customer.update({
          where: { id: order.customerId },
          data: { loyaltyPoints: { increment: order.loyaltyPointsUsed } },
        });
        await tx.loyaltyTransaction.create({
          data: {
            customerId: order.customerId,
            type: 'ADJUSTED',
            points: order.loyaltyPointsUsed,
            reason: `Refunded points for cancelled order ${order.orderNumber}`,
            reference: order.id,
          },
        });
      }
      if (order.couponId) {
        await tx.coupon.update({
          where: { id: order.couponId },
          data: { currentUsage: { decrement: 1 } },
        });
      }
      return updated;
    });

    void this.audit.log({
      userId: user.sub,
      action: 'order.cancelled',
      resource: 'order',
      resourceId: id,
      metadata: { reason: input.reason },
    });
    void this.events.emit('order.cancelled', {
      orderId: id,
      branchId: order.branchId,
      orderNumber: order.orderNumber,
      data: { reason: input.reason },
    });

    return this.findById(cancelled.id, user);
  }

  // -------------------------------------------------------------------------
  //  Internal helpers
  // -------------------------------------------------------------------------

  private async assertCanRead(
    order: { customerId: string | null; branchId: string },
    user: JwtPayload | null,
  ): Promise<void> {
    if (!user) throw new ForbiddenException('Authentication required');
    if (user.role === 'ADMIN') return;
    if (user.role === 'CUSTOMER') {
      if (!order.customerId) throw new ForbiddenException('Order does not belong to a customer');
      const c = await this.prisma.customer.findFirst({
        where: { id: order.customerId, userId: user.sub },
        select: { id: true },
      });
      if (!c) throw new ForbiddenException('Order does not belong to this customer');
      return;
    }
    if (user.branchId && user.branchId !== order.branchId) {
      throw new ForbiddenException('Order belongs to a different branch');
    }
  }

  private extractMeta(meta: unknown, key: string): string | null {
    if (!meta || typeof meta !== 'object') return null;
    const val = (meta as Record<string, unknown>)[key];
    return typeof val === 'string' ? val : null;
  }

  private mapOrder(order: {
    id: string;
    orderNumber: string;
    branchId: string;
    customerId: string | null;
    type: 'DINE_IN' | 'TAKEAWAY' | 'DELIVERY';
    source: 'POS' | 'WEB' | 'MOBILE_APP' | 'QR_TABLE' | 'PHONE' | 'THIRD_PARTY';
    status: 'PENDING' | 'CONFIRMED' | 'IN_PROGRESS' | 'READY' | 'COMPLETED' | 'CANCELLED' | 'REFUNDED';
    kitchenStatus: 'QUEUED' | 'PREPARING' | 'READY' | 'SERVED';
    tableNumber: string | null;
    subtotalInPaise: number;
    taxInPaise: number;
    discountInPaise: number;
    tipInPaise: number;
    deliveryFeeInPaise: number;
    totalInPaise: number;
    loyaltyPointsUsed: number;
    loyaltyPointsEarned: number;
    invoiceNumber: string | null;
    metadata: unknown;
    estimatedReadyAt: Date | null;
    createdAt: Date;
    updatedAt: Date;
    items: Array<{
      id: string;
      productId: string;
      productName: string;
      productPriceInPaise: number;
      productTaxRate: { toString(): string };
      quantity: number;
      lineSubtotalInPaise: number;
      lineTaxInPaise: number;
      lineTotalInPaise: number;
      notes: string | null;
    }>;
    payments: Array<{
      id: string;
      method: string;
      status: string;
      amountInPaise: number;
      gateway: string | null;
      gatewayOrderId: string | null;
      capturedAt: Date | null;
    }>;
  }): OrderResponse {
    const m = (order.metadata ?? {}) as Record<string, number>;
    return {
      id: order.id,
      orderNumber: order.orderNumber,
      branchId: order.branchId,
      customerId: order.customerId,
      type: order.type,
      source: order.source,
      status: order.status,
      kitchenStatus: order.kitchenStatus,
      tableNumber: order.tableNumber,
      items: order.items.map((i) => ({
        id: i.id,
        productId: i.productId,
        productName: i.productName,
        quantity: i.quantity,
        productPriceInPaise: i.productPriceInPaise,
        productTaxRate: Number(i.productTaxRate.toString()),
        lineSubtotalInPaise: i.lineSubtotalInPaise,
        lineTaxInPaise: i.lineTaxInPaise,
        lineTotalInPaise: i.lineTotalInPaise,
        notes: i.notes,
      })),
      subtotalInPaise: order.subtotalInPaise,
      taxInPaise: order.taxInPaise,
      discountInPaise: order.discountInPaise,
      tipInPaise: order.tipInPaise,
      deliveryFeeInPaise: order.deliveryFeeInPaise,
      totalInPaise: order.totalInPaise,
      loyaltyPointsUsed: order.loyaltyPointsUsed,
      loyaltyPointsEarned: order.loyaltyPointsEarned,
      invoiceNumber: order.invoiceNumber,
      cgstInPaise: m.cgstInPaise ?? 0,
      sgstInPaise: m.sgstInPaise ?? 0,
      igstInPaise: m.igstInPaise ?? 0,
      payments: order.payments.map((p) => ({
        id: p.id,
        method: p.method,
        status: p.status,
        amountInPaise: p.amountInPaise,
        gateway: p.gateway,
        gatewayOrderId: p.gatewayOrderId,
        capturedAt: p.capturedAt ? p.capturedAt.toISOString() : null,
      })),
      estimatedReadyAt: order.estimatedReadyAt ? order.estimatedReadyAt.toISOString() : null,
      createdAt: order.createdAt.toISOString(),
      updatedAt: order.updatedAt.toISOString(),
    };
  }
}
