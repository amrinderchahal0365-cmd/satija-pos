/**
 * Receipt formatter — turns an order/invoice document into the structured
 * lines the ESC/POS builder expects. Same data shape used for the
 * browser fallback receipt view.
 */

import { buildReceipt, type PrintLine } from './escpos';
import { formatDateTime, formatPrice, formatPriceDetail } from './format';

export interface ReceiptInput {
  branch: { name: string; address: string; gstNumber: string | null };
  invoiceNumber: string;
  orderNumber: string;
  placedAt: string;
  cashier: string | null;
  type: string;
  tableNumber?: string | null;
  customer: { name: string | null; phone: string | null };
  lines: Array<{
    description: string;
    quantity: number;
    unitPriceInPaise: number;
    lineTotalInPaise: number;
  }>;
  subtotalInPaise: number;
  cgstInPaise: number;
  sgstInPaise: number;
  totalInPaise: number;
  discountInPaise: number;
  tipInPaise: number;
  payments: Array<{ method: string; amountInPaise: number }>;
  changeInPaise: number;
}

const COLS = 32;

function pad(left: string, right: string, width = COLS): string {
  if (left.length + right.length >= width) {
    return left.slice(0, width - right.length - 1) + ' ' + right;
  }
  return left + ' '.repeat(width - left.length - right.length) + right;
}

function divider(char = '-'): string {
  return char.repeat(COLS);
}

export function formatReceiptLines(r: ReceiptInput): PrintLine[] {
  const lines: PrintLine[] = [];

  lines.push({ text: r.branch.name.toUpperCase(), align: 'center', bold: true, doubleHeight: true });
  lines.push({ text: r.branch.address, align: 'center' });
  if (r.branch.gstNumber) {
    lines.push({ text: `GSTIN: ${r.branch.gstNumber}`, align: 'center' });
  }
  lines.push({ text: divider('=') });

  lines.push({ text: pad(`Invoice`, r.invoiceNumber) });
  lines.push({ text: pad(`Order`, r.orderNumber) });
  lines.push({ text: pad(`Date`, formatDateTime(r.placedAt)) });
  if (r.cashier) lines.push({ text: pad(`Cashier`, r.cashier) });
  lines.push({ text: pad(`Type`, r.type + (r.tableNumber ? ` · T${r.tableNumber}` : '')) });
  if (r.customer.name) lines.push({ text: pad(`Guest`, r.customer.name) });
  if (r.customer.phone) lines.push({ text: pad(`Phone`, r.customer.phone) });

  lines.push({ text: divider('-') });
  lines.push({ text: pad('ITEM', 'AMOUNT'), bold: true });
  lines.push({ text: divider('-') });

  for (const item of r.lines) {
    const heading = `${item.quantity} x ${item.description}`;
    lines.push({ text: pad(heading, formatPrice(item.lineTotalInPaise)) });
    if (item.quantity > 1) {
      lines.push({ text: pad(`  @ ${formatPrice(item.unitPriceInPaise)}`, '') });
    }
  }

  lines.push({ text: divider('-') });
  lines.push({ text: pad('Subtotal', formatPrice(r.subtotalInPaise)) });
  if (r.discountInPaise > 0) {
    lines.push({ text: pad('Discount', `-${formatPrice(r.discountInPaise)}`) });
  }
  lines.push({ text: pad(`CGST`, formatPrice(r.cgstInPaise)) });
  lines.push({ text: pad(`SGST`, formatPrice(r.sgstInPaise)) });
  if (r.tipInPaise > 0) lines.push({ text: pad('Tip', formatPrice(r.tipInPaise)) });
  lines.push({ text: divider('=') });
  lines.push({
    text: pad('TOTAL', formatPriceDetail(r.totalInPaise)),
    bold: true,
    doubleHeight: true,
  });
  lines.push({ text: divider('=') });

  for (const p of r.payments) {
    lines.push({ text: pad(p.method, formatPrice(p.amountInPaise)) });
  }
  if (r.changeInPaise > 0) {
    lines.push({ text: pad('Change', formatPrice(r.changeInPaise)) });
  }

  lines.push({ text: '' });
  lines.push({ text: 'Thank you for choosing Satija.', align: 'center' });
  lines.push({ text: 'satija.example', align: 'center' });
  return lines;
}

export function buildReceiptBytes(r: ReceiptInput, cashDrawer = false): Uint8Array {
  return buildReceipt(formatReceiptLines(r), { columns: COLS, cut: true, cashDrawer });
}
