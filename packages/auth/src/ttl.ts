/**
 * Parse zeit/ms-style TTL strings like '15m', '7d', '500ms' into milliseconds.
 * Throws on invalid input. Used for cookie maxAge and refresh-token expiry.
 */

const UNIT_TO_MS: Record<string, number> = {
  ms: 1,
  s: 1_000,
  m: 60_000,
  h: 3_600_000,
  d: 86_400_000,
  w: 604_800_000,
};

const TTL_PATTERN = /^(\d+)\s*(ms|s|m|h|d|w)$/i;

export function parseTtl(ttl: string): number {
  const match = TTL_PATTERN.exec(ttl.trim());
  if (!match) {
    throw new Error(`parseTtl: invalid TTL string: ${JSON.stringify(ttl)}`);
  }
  const [, valueStr, unit] = match;
  const value = Number(valueStr);
  const ms = UNIT_TO_MS[unit!.toLowerCase()];
  if (!Number.isFinite(value) || ms === undefined) {
    throw new Error(`parseTtl: invalid TTL: ${ttl}`);
  }
  return value * ms;
}

/** Returns a future Date `ttl` from now. */
export function ttlToDate(ttl: string, from: Date = new Date()): Date {
  return new Date(from.getTime() + parseTtl(ttl));
}
