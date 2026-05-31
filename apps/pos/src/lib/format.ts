/** Money is integer paise everywhere on the wire. Format only at the edge. */

const INR = new Intl.NumberFormat('en-IN', {
  style: 'currency', currency: 'INR',
  minimumFractionDigits: 0, maximumFractionDigits: 0,
});
const INR_DETAIL = new Intl.NumberFormat('en-IN', {
  style: 'currency', currency: 'INR',
  minimumFractionDigits: 2, maximumFractionDigits: 2,
});

export function formatPrice(paise: number): string {
  if (!Number.isFinite(paise)) return '₹0';
  if (paise % 100 === 0) return INR.format(paise / 100);
  return INR_DETAIL.format(paise / 100);
}

export function formatPriceDetail(paise: number): string {
  return INR_DETAIL.format((paise || 0) / 100);
}

export function formatTime(value: string | Date): string {
  const d = typeof value === 'string' ? new Date(value) : value;
  return new Intl.DateTimeFormat('en-IN', {
    hour: 'numeric', minute: '2-digit', hour12: true,
  }).format(d);
}

export function formatDateTime(value: string | Date): string {
  const d = typeof value === 'string' ? new Date(value) : value;
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit', month: 'short', year: 'numeric',
    hour: 'numeric', minute: '2-digit', hour12: true,
  }).format(d);
}

/** "ABC123" — the receipt-friendly short form of an order number. */
export function shortOrderNumber(orderNumber: string): string {
  const parts = orderNumber.split('-');
  return parts.length >= 3 ? parts[parts.length - 1]! : orderNumber;
}
