'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth';

/** Decides where the operator lands on first paint. */
export default function PosLanding(): JSX.Element {
  const router = useRouter();
  const status = useAuth((s) => s.status);
  const hydrate = useAuth((s) => s.hydrate);

  useEffect(() => { void hydrate(); }, [hydrate]);

  useEffect(() => {
    if (status === 'guest') router.replace('/login');
    if (status === 'authenticated') router.replace('/sale');
  }, [status, router]);

  return (
    <div className="grid min-h-screen place-items-center">
      <div className="text-center">
        <p className="font-mono text-[10px] uppercase tracking-[0.4em] text-brand">Satija POS</p>
        <p className="mt-3 text-sm text-ink-muted">Initialising terminal…</p>
      </div>
    </div>
  );
}
