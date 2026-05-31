import { ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { PrismaClient } from '@satija/db';
import { PRISMA_CLIENT } from '../prisma/prisma.module';
import { OrderNumberService } from './order-number.service';

export interface InvoiceLine {
  description: string;
  quantity: number;
  unitPriceInPaise: number;
  taxRate: number;
  taxableInPaise: number;
  cgstInPaise: number;
  sgstInPaise: number;
  igstInPaise: number;
  lineTotalInPaise: number;
}

export interface InvoiceDocument {
  invoiceNumber: string;
  issuedAt: string;
  branch: {
    name: string;
    slug: string;
    address: string;
    gstNumber: string | null;
    state: string;
  };
  customer: { name: string | null; phone: string | null; email: string | null };
  order: { id: string; orderNumber: string; type: string; placedAt: string };
  lines: InvoiceLine[];
  subtotalInPaise: number;
  cgstInPaise: number;
  sgstInPaise: number;
  igstInPaise: number;
  totalTaxInPaise: number;
  discountInPaise: number;
  tipInPaise: number;
  deliveryFeeInPaise: number;
  totalInPaise: number;
  payment: {
    method: string;
    status: string;
    gatewayTransactionId: string | null;
    capturedAt: string | null;
  } | null;
}

/**
 * GST-compliant invoice generator. Allocates a fiscal-year-aware invoice
 * number on first read so cancelled orders don't burn a number. The
 * number is stored on the Order, so subsequent reads return the same id.
 */
@Injectable()
export class InvoicesService {
  constructor(
    @Inject(PRISMA_CLIENT) private readonly prisma: PrismaClient,
    private readonly numbers: OrderNumberService,
  ) {}

  async build(orderId: string): Promise<InvoiceDocument> {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: {
        items: true,
        payments: true,
        branch: true,
        customer: { select: { name: true, email: true, phone: true } },
      },
    });
    if (!order) throw new NotFoundException('Order not found');
    if (order.status === 'CANCELLED') {
      throw new ConflictException('Cancelled orders do not get invoices');
    }

    let invoiceNumber = order.invoiceNumber;
    if (!invoiceNumber) {
      invoiceNumber = await this.numbers.allocateInvoiceNumber(order.branch.slug);
      await this.prisma.order.update({ where: { id: order.id }, data: { invoiceNumber } });
    }

    const meta = (order.metadata ?? {}) as Record<string, number>;
    const cgst = meta.cgstInPaise ?? Math.floor(order.taxInPaise / 2);
    const sgst = meta.sgstInPaise ?? order.taxInPaise - cgst;
    const igst = meta.igstInPaise ?? 0;

    const lines: InvoiceLine[] = order.items.map((item) => {
      const lineCgst = Math.floor(item.lineTaxInPaise / 2);
      const lineSgst = item.lineTaxInPaise - lineCgst;
      return {
        description: item.productName,
        quantity: item.quantity,
        unitPriceInPaise: item.productPriceInPaise,
        taxRate: Number(item.productTaxRate.toString()),
        taxableInPaise: item.lineSubtotalInPaise,
        cgstInPaise: lineCgst,
        sgstInPaise: lineSgst,
        igstInPaise: 0,
        lineTotalInPaise: item.lineTotalInPaise,
      };
    });

    const captured = order.payments.find((p) => p.status === 'CAPTURED');

    return {
      invoiceNumber,
      issuedAt: new Date().toISOString(),
      branch: {
        name: order.branch.name,
        slug: order.branch.slug,
        address: `${order.branch.address}, ${order.branch.city}, ${order.branch.state} ${order.branch.postalCode}`,
        gstNumber: order.branch.gstNumber,
        state: order.branch.state,
      },
      customer: {
        name: order.customer?.name ?? order.guestName ?? null,
        phone: order.customer?.phone ?? order.guestPhone ?? null,
        email: order.customer?.email ?? null,
      },
      order: {
        id: order.id,
        orderNumber: order.orderNumber,
        type: order.type,
        placedAt: order.createdAt.toISOString(),
      },
      lines,
      subtotalInPaise: order.subtotalInPaise,
      cgstInPaise: cgst,
      sgstInPaise: sgst,
      igstInPaise: igst,
      totalTaxInPaise: order.taxInPaise,
      discountInPaise: order.discountInPaise,
      tipInPaise: order.tipInPaise,
      deliveryFeeInPaise: order.deliveryFeeInPaise,
      totalInPaise: order.totalInPaise,
      payment: captured
        ? {
            method: captured.method,
            status: captured.status,
            gatewayTransactionId: captured.gatewayTransactionId,
            capturedAt: captured.capturedAt ? captured.capturedAt.toISOString() : null,
          }
        : null,
    };
  }
}
