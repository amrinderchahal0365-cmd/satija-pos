import argon2 from 'argon2';

export interface Argon2Options {
  /** Memory in KiB. Default 65536 (64 MiB). */
  memoryCost?: number;
  /** Number of passes. Default 3. */
  timeCost?: number;
  /** Parallelism. Default 4. */
  parallelism?: number;
}

const DEFAULTS: Required<Argon2Options> = {
  memoryCost: 65536,
  timeCost: 3,
  parallelism: 4,
};

/**
 * Hash a plaintext password using Argon2id.
 * Returns the encoded hash including all parameters and salt.
 */
export async function hashPassword(password: string, options: Argon2Options = {}): Promise<string> {
  if (!password || password.length === 0) {
    throw new Error('hashPassword: empty password');
  }
  const opts = { ...DEFAULTS, ...options };
  return argon2.hash(password, {
    type: argon2.argon2id,
    memoryCost: opts.memoryCost,
    timeCost: opts.timeCost,
    parallelism: opts.parallelism,
  });
}

/**
 * Verify a password against an encoded Argon2 hash. Returns false on any
 * error (corrupt hash, wrong password, etc.) — never throws — to keep
 * callers' control flow simple and resistant to error-channel oracles.
 */
export async function verifyPassword(hash: string, password: string): Promise<boolean> {
  try {
    return await argon2.verify(hash, password);
  } catch {
    return false;
  }
}

/**
 * Constant-time-friendly verification when the user might not exist.
 * Always runs an Argon2 verify against a dummy hash if the real hash is
 * absent so request timing does not leak account existence.
 */
const DUMMY_HASH =
  '$argon2id$v=19$m=65536,t=3,p=4$ZHVtbXktZHVtbXktZHVtbXk$Y7nRXjLVZi6N8LZF6CUw0nXp7dh2ePZ6NcCQ04oNxGQ';

export async function verifyPasswordSafe(hash: string | null | undefined, password: string): Promise<boolean> {
  const realHash = hash ?? DUMMY_HASH;
  const valid = await verifyPassword(realHash, password);
  return Boolean(hash) && valid;
}
