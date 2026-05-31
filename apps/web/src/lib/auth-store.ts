/**
 * Auth state for the customer web app.
 *
 * Storage strategy:
 *   - Access token  → in-memory (Zustand state). Lost on hard refresh; we
 *     re-acquire by calling /auth/refresh on app boot if a refresh cookie
 *     exists. This avoids the XSS exposure of localStorage-stored JWTs.
 *   - Refresh token → HttpOnly + Secure cookie set by the API on
 *     login/register/refresh — never readable from JS.
 *   - User profile  → kept in state alongside the access token.
 */

'use client';

import { create } from 'zustand';
import { authApi, ApiClientError } from './api-client';
import type { AuthResponse, UserResponse } from '@satija/types';

interface AuthState {
  accessToken: string | null;
  accessTokenExpiresAt: number | null; // ms epoch
  user: UserResponse | null;
  status: 'unknown' | 'authenticated' | 'guest' | 'loading';

  hydrate: () => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  register: (input: { email: string; password: string; name: string; phone?: string }) => Promise<void>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
}

function setFromAuthResponse(set: (partial: Partial<AuthState>) => void, res: AuthResponse): void {
  set({
    accessToken: res.accessToken,
    accessTokenExpiresAt: new Date(res.accessTokenExpiresAt).getTime(),
    user: res.user,
    status: 'authenticated',
  });
}

export const useAuth = create<AuthState>((set, get) => ({
  accessToken: null,
  accessTokenExpiresAt: null,
  user: null,
  status: 'unknown',

  hydrate: async () => {
    if (get().status !== 'unknown') return;
    set({ status: 'loading' });
    try {
      const res = await authApi.refresh();
      setFromAuthResponse(set, res);
    } catch (err) {
      if (!(err instanceof ApiClientError) || err.status !== 401) {
        // Non-401 means an actual problem worth surfacing in the console.
        // 401 just means "no valid refresh cookie" → user is a guest.
        // eslint-disable-next-line no-console
        console.warn('[auth] hydrate failed:', err);
      }
      set({ accessToken: null, accessTokenExpiresAt: null, user: null, status: 'guest' });
    }
  },

  login: async (email, password) => {
    const res = await authApi.login({ email, password });
    setFromAuthResponse(set, res);
  },

  register: async (input) => {
    const res = await authApi.register({ ...input, marketingConsent: false });
    setFromAuthResponse(set, res);
  },

  logout: async () => {
    try {
      await authApi.logout();
    } finally {
      set({ accessToken: null, accessTokenExpiresAt: null, user: null, status: 'guest' });
    }
  },

  refresh: async () => {
    const res = await authApi.refresh();
    setFromAuthResponse(set, res);
  },
}));

/** Returns the current access token, refreshing first if it's within 60s of expiry. */
export async function withFreshToken<T>(fn: (token: string) => Promise<T>): Promise<T> {
  const { accessToken, accessTokenExpiresAt, refresh } = useAuth.getState();

  const expiresIn = accessTokenExpiresAt ? accessTokenExpiresAt - Date.now() : 0;
  if (!accessToken || expiresIn < 60_000) {
    await refresh();
  }

  const token = useAuth.getState().accessToken;
  if (!token) throw new ApiClientError(401, { statusCode: 401, message: 'Not authenticated' });
  return fn(token);
}
