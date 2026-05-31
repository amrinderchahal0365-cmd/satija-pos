/**
 * All money in this codebase is stored as integer paise (1 INR = 100 paise).
 * Formatting always goes through these helpers — never call `.toFixed()`
 * or string-concat ₹ inline.
 */

const INR = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

const INR_DETAIL = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatPrice(paise: number): string {
  if (!Number.isFinite(paise)) return '₹0';
  // Whole-rupee amounts (typical for menu items) read cleaner without decimals.
  if (paise % 100 === 0) return INR.format(paise / 100);
  return INR_DETAIL.format(paise / 100);
}

export function formatPriceDetail(paise: number): string {
  return INR_DETAIL.format((paise || 0) / 100);
}

export function rupeesToPaise(rupees: number): number {
  if (!Number.isFinite(rupees)) return 0;
  return Math.round(rupees * 100);
}

const DATE_LONG = new Intl.DateTimeFormat('en-IN', {
  weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
});

const TIME_SHORT = new Intl.DateTimeFormat('en-IN', {
  hour: 'numeric', minute: '2-digit', hour12: true,
});

export function formatDate(value: string | Date): string {
  return DATE_LONG.format(typeof value === 'string' ? new Date(value) : value);
}

export function formatTime(value: string | Date): string {
  return TIME_SHORT.format(typeof value === 'string' ? new Date(value) : value);
}

export function formatRelativeTime(value: string | Date): string {
  const target = typeof value === 'string' ? new Date(value) : value;
  const diffSec = Math.round((target.getTime() - Date.now()) / 1000);
  const abs = Math.abs(diffSec);

  const units: Array<[Intl.RelativeTimeFormatUnit, number]> = [
    ['year', 31_536_000],
    ['month', 2_592_000],
    ['week', 604_800],
    ['day', 86_400],
    ['hour', 3600],
    ['minute', 60],
    ['second', 1],
  ];
  const rtf = new Intl.RelativeTimeFormat('en-IN', { numeric: 'auto' });
  for (const [unit, seconds] of units) {
    if (abs >= seconds || unit === 'second') {
      return rtf.format(Math.round(diffSec / seconds), unit);
    }
  }
  return rtf.format(0, 'second');
}
