'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { LogOut, Printer, Receipt, History } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { ProductGrid } from '@/components/sale/ProductGrid';
import { CartPanel } from '@/components/sale/CartPanel';
import { HoldsBar } from '@/components/sale/HoldsBar';
import { CheckoutDrawer } from '@/components/checkout/CheckoutDrawer';
import { useAuth } from '@/lib/auth';
import { usePrinter } from '@/lib/printer';
import { cn } from '@/lib/cn';

export function SaleShell(): JSX.Element {
  const router = useRouter();
  const status = useAuth((s) => s.status);
  const user = useAuth((s) => s.user);
  const logout = useAuth((s) => s.logout);
  const hydrate = useAuth((s) => s.hydrate);

  const printerStatus = usePrinter((s) => s.status);
  const connectPrinter = usePrinter((s) => s.connect);
  const reconnectPrinter = usePrinter((s) => s.reconnect);

  const [checkoutOpen, setCheckoutOpen] = useState(false);

  useEffect(() => { void hydrate(); }, [hydrate]);
  useEffect(() => {
    if (status === 'guest') router.replace('/login');
  }, [status, router]);
  useEffect(() => { void reconnectPrinter(); }, [reconnectPrinter]);

  if (status !== 'authenticated' || !user) {
    return (
      <div className="grid min-h-screen place-items-center text-ink-muted">
        Loading terminal…
      </div>
    );
  }

  return (
    <div className="flex h-screen flex-col">
      <header className="flex items-center justify-between border-b border-line bg-surface px-5 py-3">
        <div className="flex items-center gap-4">
          <p className="font-mono text-[10px] uppercase tracking-[0.4em] text-brand">Satija POS</p>
          <span className="hidden text-xs text-ink-dim md:inline">
            {user.branch?.name ?? 'No branch'} · {user.role.name}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void connectPrinter()}
            className={cn(
              'inline-flex h-10 items-center gap-2 rounded-lg border px-3 text-xs font-medium transition',
              printerStatus === 'connected' ? 'border-ok/50 bg-ok/10 text-ok' :
              printerStatus === 'connecting' ? 'border-line bg-elev text-ink-muted' :
              printerStatus === 'error' ? 'border-bad/40 bg-bad/10 text-bad' :
              'border-line bg-elev text-ink-muted hover:text-ink'
            )}
            aria-label="Connect printer"
          >
            <Printer size={14} aria-hidden="true" />
            {printerStatus === 'connected' ? 'Printer ready' :
             printerStatus === 'connecting' ? 'Connecting…' :
             printerStatus === 'error' ? 'Printer error' : 'Connect printer'}
          </button>
          <Link href="/orders">
            <Button variant="secondary" size="sm">
              <History size={14} aria-hidden="true" /> Orders
            </Button>
          </Link>
          <Button variant="ghost" size="sm" onClick={() => void logout().then(() => router.replace('/login'))}>
            <LogOut size={14} aria-hidden="true" /> Sign out
          </Button>
        </div>
      </header>

      <div className="border-b border-line bg-canvas px-4 py-2">
        <HoldsBar />
      </div>

      <div className="grid flex-1 overflow-hidden lg:grid-cols-[1fr_22rem]">
        <ProductGrid />
        <CartPanel onCheckout={() => setCheckoutOpen(true)} />
      </div>

      {checkoutOpen ? (
        <CheckoutDrawer onClose={() => setCheckoutOpen(false)} />
      ) : null}
    </div>
  );
}
