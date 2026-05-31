'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { Award, Calendar, LogOut, Mail, Phone, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useAuth } from '@/lib/auth-store';

export function AccountClient(): JSX.Element {
  const router = useRouter();
  const status = useAuth((s) => s.status);
  const user = useAuth((s) => s.user);
  const logout = useAuth((s) => s.logout);

  useEffect(() => {
    if (status === 'guest') router.replace('/login?next=/account');
  }, [status, router]);

  if (status === 'unknown' || status === 'loading' || !user) {
    return <SkeletonState />;
  }

  return (
    <>
      <p className="mt-5 text-cream/65">Welcome back, <span className="text-cream">{user.name}</span>.</p>

      <div className="mt-10 grid gap-6 md:grid-cols-3">
        <article className="rounded-3xl border border-white/8 bg-ink-soft p-7 md:col-span-2">
          <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-saffron">Profile</p>
          <h2 className="mt-3 font-display text-2xl text-cream">{user.name}</h2>
          <ul className="mt-6 space-y-3 text-sm text-cream/70">
            <li className="flex items-center gap-3">
              <Mail size={14} className="text-cream/45" aria-hidden="true" /> {user.email}
              {user.emailVerified ? (
                <span className="ml-auto inline-flex items-center gap-1 text-xs text-olive">
                  <ShieldCheck size={12} aria-hidden="true" /> Verified
                </span>
              ) : null}
            </li>
            {user.phone ? (
              <li className="flex items-center gap-3">
                <Phone size={14} className="text-cream/45" aria-hidden="true" /> {user.phone}
              </li>
            ) : null}
            <li className="flex items-center gap-3">
              <Calendar size={14} className="text-cream/45" aria-hidden="true" />
              <span>Member since {new Date(user.createdAt).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}</span>
            </li>
          </ul>
          <div className="mt-7 flex flex-wrap gap-3">
            <Button variant="secondary" onClick={() => router.push('/orders')}>Order history</Button>
            <Button variant="ghost" onClick={() => void logout().then(() => router.push('/'))}>
              <LogOut size={14} aria-hidden="true" /> Sign out
            </Button>
          </div>
        </article>

        <article className="rounded-3xl border border-saffron/25 bg-gradient-to-br from-saffron/10 via-ink-soft to-coral/5 p-7">
          <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-saffron">Loyalty</p>
          <p className="mt-3 inline-flex items-center gap-2 font-display text-3xl text-cream">
            <Award size={20} className="text-saffron" aria-hidden="true" /> Bronze
          </p>
          <p className="mt-3 text-sm text-cream/65">
            Earn 1 point per ₹10. 100 points = ₹100 off your next order.
          </p>
          <div className="mt-6 rounded-xl border border-white/12 bg-ink/55 px-4 py-3 text-center">
            <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-saffron">Points</p>
            <p className="mt-1 font-display text-2xl text-cream">0</p>
          </div>
          <Link href="/loyalty" className="mt-5 block text-center font-mono text-[10px] uppercase tracking-[0.3em] text-saffron hover:text-saffron-glow">
            How loyalty works →
          </Link>
        </article>
      </div>

      <article className="mt-6 rounded-3xl border border-white/8 bg-ink-soft p-7">
        <div className="flex items-center justify-between">
          <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-saffron">Recent orders</p>
          <Link href="/orders" className="font-mono text-[10px] uppercase tracking-[0.3em] text-cream/55 hover:text-saffron">
            See all →
          </Link>
        </div>
        <p className="mt-6 text-sm text-cream/55">
          Once you place your first order it will live here — with live tracking, receipts, and one-tap reorder.
        </p>
        <Link href="/menu" className="mt-6 inline-block">
          <Button>Browse the menu</Button>
        </Link>
      </article>
    </>
  );
}

function SkeletonState(): JSX.Element {
  return (
    <div className="mt-10 grid gap-6 md:grid-cols-3">
      <div className="skeleton h-64 rounded-3xl md:col-span-2" />
      <div className="skeleton h-64 rounded-3xl" />
    </div>
  );
}
