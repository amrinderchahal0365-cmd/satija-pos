import jwt from 'jsonwebtoken';

export interface JwtPayload {
  /** Subject — user id */
  sub: string;
  email: string;
  /** Role name (RoleName enum value) */
  role: string;
  /** Branch id, null for super-admins or customers without a home branch */
  branchId: string | null;
  /** Permission keys flattened from role.permissions */
  permissions: string[];
  iat?: number;
  exp?: number;
  iss?: string;
  aud?: string;
}

export interface JwtConfig {
  secret: string;
  /** zeit/ms style — '15m', '7d', etc. */
  ttl: string;
  issuer?: string;
  audience?: string;
}

/** Sign an access token. Throws if config.secret is missing or too short. */
export function signAccessToken(
  payload: Omit<JwtPayload, 'iat' | 'exp' | 'iss' | 'aud'>,
  config: JwtConfig,
): { token: string; expiresAt: Date } {
  if (!config.secret || config.secret.length < 32) {
    throw new Error('signAccessToken: secret must be at least 32 characters');
  }
  const token = jwt.sign(payload, config.secret, {
    expiresIn: config.ttl as jwt.SignOptions['expiresIn'],
    issuer: config.issuer ?? 'satija',
    audience: config.audience,
  });
  const decoded = jwt.decode(token) as { exp?: number } | null;
  const expiresAt = decoded?.exp ? new Date(decoded.exp * 1000) : new Date(Date.now() + 15 * 60_000);
  return { token, expiresAt };
}

/**
 * Verify an access token's signature and expiry. Throws on any failure.
 * Callers should map the thrown error to HTTP 401.
 */
export function verifyAccessToken(token: string, config: JwtConfig): JwtPayload {
  return jwt.verify(token, config.secret, {
    issuer: config.issuer ?? 'satija',
    audience: config.audience,
  }) as JwtPayload;
}

/** Decode without verifying — for diagnostics only. Never trust the result. */
export function unsafeDecode(token: string): JwtPayload | null {
  try {
    return jwt.decode(token) as JwtPayload | null;
  } catch {
    return null;
  }
}
