/**
 * Cart pricing. Mirrors the API's OrderPricingService formula so the POS
 * shows the operator the SAME total the server will compute. The server
 * is still authoritative — this is a UI preview, integer-paise correct.
 */

import type { CartLine } from './cart';

export interface PricedTotals {
  subtotalInPaise: number;
  taxInPaise: number;
  cgstInPaise: number;
  sgstInPaise: number;
  totalInPaise: number;
  itemCount: number;
}

export function priceCart(lines: CartLine[], tipInPaise = 0): PricedTotals {
  let subtotal = 0;
  let tax = 0;
  let count = 0;

  for (const l of lines) {
    const lineSubtotal = l.unitPriceInPaise * l.quantity;
    const lineTax = l.isTaxInclusive
      ? lineSubtotal - Math.round((lineSubtotal * 100) / (100 + l.taxRate))
      : Math.round((lineSubtotal * l.taxRate) / 100);
    subtotal += l.isTaxInclusive ? lineSubtotal - lineTax : lineSubtotal;
    tax += lineTax;
    count += l.quantity;
  }

  const cgst = Math.floor(tax / 2);
  const sgst = tax - cgst;
  const total = Math.max(0, subtotal + tax + tipInPaise);

  return {
    subtotalInPaise: subtotal,
    taxInPaise: tax,
    cgstInPaise: cgst,
    sgstInPaise: sgst,
    totalInPaise: total,
    itemCount: count,
  };
}
