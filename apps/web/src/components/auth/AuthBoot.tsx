'use client';

import { useEffect } from 'react';
import { useAuth } from '@/lib/auth-store';

/**
 * Mounted once at the root layout. On first paint it asks the API to
 * exchange the HttpOnly refresh cookie (if any) for an access token, so
 * the user is silently re-authenticated without needing to log in again.
 *
 * Renders nothing — purely a side-effect component.
 */
export function AuthBoot(): null {
  useEffect(() => {
    void useAuth.getState().hydrate();
  }, []);

  return null;
}
