/**
 * POS auth store. Mirrors the customer web's pattern (access in memory,
 * refresh in HttpOnly cookie) but enforces a staff-only RBAC gate: the
 * /pos shell rejects CUSTOMER role with a friendly redirect.
 */

'use client';

import { create } from 'zustand';
import { api, ApiError } from './api';
import type { UserResponse } from '@satija/types';

const STAFF_ROLES = new Set(['ADMIN', 'MANAGER', 'CASHIER']);

interface AuthState {
  status: 'unknown' | 'loading' | 'authenticated' | 'guest';
  user: UserResponse | null;
  accessToken: string | null;
  accessTokenExpiresAt: number | null;
  branchId: string | null;
  hydrate: () => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
  selectBranch: (branchId: string) => void;
}

function isStaff(user: UserResponse): boolean {
  return STAFF_ROLES.has(user.role.name);
}

export const useAuth = create<AuthState>((set, get) => ({
  status: 'unknown',
  user: null,
  accessToken: null,
  accessTokenExpiresAt: null,
  branchId: null,

  hydrate: async () => {
    if (get().status !== 'unknown') return;
    set({ status: 'loading' });
    try {
      const res = await api.refresh();
      if (!isStaff(res.user)) {
        await api.logout().catch(() => undefined);
        set({ status: 'guest', user: null, accessToken: null, accessTokenExpiresAt: null, branchId: null });
        return;
      }
      set({
        status: 'authenticated',
        user: res.user,
        accessToken: res.accessToken,
        accessTokenExpiresAt: new Date(res.accessTokenExpiresAt).getTime(),
        branchId: get().branchId ?? res.user.branch?.id ?? null,
      });
    } catch (err) {
      if (!(err instanceof ApiError) || err.status !== 401) {
        // eslint-disable-next-line no-console
        console.warn('[pos auth] hydrate', err);
      }
      set({ status: 'guest', user: null, accessToken: null, accessTokenExpiresAt: null, branchId: null });
    }
  },

  login: async (email, password) => {
    const res = await api.login(email, password);
    if (!isStaff(res.user)) {
      await api.logout().catch(() => undefined);
      throw new ApiError(403, { statusCode: 403, message: 'This account is not authorised for the POS.' });
    }
    set({
      status: 'authenticated',
      user: res.user,
      accessToken: res.accessToken,
      accessTokenExpiresAt: new Date(res.accessTokenExpiresAt).getTime(),
      branchId: res.user.branch?.id ?? null,
    });
  },

  logout: async () => {
    try { await api.logout(); } finally {
      set({ status: 'guest', user: null, accessToken: null, accessTokenExpiresAt: null, branchId: null });
    }
  },

  refresh: async () => {
    const res = await api.refresh();
    if (!isStaff(res.user)) {
      throw new ApiError(403, { statusCode: 403, message: 'Account not authorised for the POS.' });
    }
    set({
      user: res.user,
      accessToken: res.accessToken,
      accessTokenExpiresAt: new Date(res.accessTokenExpiresAt).getTime(),
      status: 'authenticated',
    });
  },

  selectBranch: (branchId) => set({ branchId }),
}));

/** Calls fn with a guaranteed-fresh access token. */
export async function withFreshToken<T>(fn: (token: string) => Promise<T>): Promise<T> {
  const state = useAuth.getState();
  const expiresIn = state.accessTokenExpiresAt ? state.accessTokenExpiresAt - Date.now() : 0;
  if (!state.accessToken || expiresIn < 60_000) {
    await state.refresh();
  }
  const token = useAuth.getState().accessToken;
  if (!token) throw new ApiError(401, { statusCode: 401, message: 'Not authenticated' });
  return fn(token);
}
