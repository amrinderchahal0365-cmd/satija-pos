'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/Button';
import { Input, Label } from '@/components/ui/Field';
import { useAuth } from '@/lib/auth';
import { ApiError } from '@/lib/api';

export default function PosLoginPage(): JSX.Element {
  const router = useRouter();
  const status = useAuth((s) => s.status);
  const login = useAuth((s) => s.login);
  const hydrate = useAuth((s) => s.hydrate);

  useEffect(() => { void hydrate(); }, [hydrate]);
  useEffect(() => {
    if (status === 'authenticated') router.replace('/sale');
  }, [status, router]);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>): Promise<void> {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await login(email, password);
      router.replace('/sale');
    } catch (err) {
      setError(err instanceof ApiError ? err.body.message : 'Could not sign in');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="grid min-h-screen place-items-center px-6">
      <div className="w-full max-w-md">
        <p className="font-mono text-[10px] uppercase tracking-[0.4em] text-brand">Satija</p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight">Operator sign in</h1>
        <p className="mt-2 text-sm text-ink-muted">Cashier, manager, or admin only.</p>

        <form onSubmit={onSubmit} className="mt-8 rounded-2xl border border-line bg-surface p-7">
          {error ? (
            <p role="alert" className="mb-5 rounded-xl border border-bad/30 bg-bad/10 px-4 py-3 text-sm text-bad">
              {error}
            </p>
          ) : null}
          <div>
            <Label htmlFor="email">Email</Label>
            <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
          </div>
          <div className="mt-5">
            <Label htmlFor="password">Password</Label>
            <Input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />
          </div>
          <Button type="submit" size="lg" className="mt-7 w-full" disabled={submitting}>
            {submitting ? 'Signing in…' : 'Sign in'}
          </Button>
        </form>
      </div>
    </div>
  );
}
