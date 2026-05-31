import { randomBytes, createHash, timingSafeEqual } from 'node:crypto';

/**
 * Generate a 256-bit cryptographically random refresh token, URL-safe.
 * The raw token is what's sent to the client; only its SHA-256 hash is
 * stored in the database, so a DB read leak cannot resurrect sessions.
 */
export function generateRefreshToken(): string {
  return randomBytes(32).toString('base64url');
}

/** Compute the canonical hash for a refresh token. SHA-256 hex. */
export function hashRefreshToken(token: string): string {
  return createHash('sha256').update(token, 'utf8').digest('hex');
}

/**
 * Generate a "family" id for a refresh-token rotation chain. Every refresh
 * issued from a given login share a family; if any member is reused after
 * being rotated, the entire family is revoked.
 */
export function generateRefreshTokenFamily(): string {
  return randomBytes(16).toString('base64url');
}

/** Constant-time equality check for hex digests of equal length. */
export function safeHashEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  try {
    return timingSafeEqual(Buffer.from(a, 'hex'), Buffer.from(b, 'hex'));
  } catch {
    return false;
  }
}
