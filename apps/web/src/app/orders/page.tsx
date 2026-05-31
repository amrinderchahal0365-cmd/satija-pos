import type { Metadata } from 'next';
import { Container } from '@/components/ui/Container';
import { OrdersClient } from './OrdersClient';

export const metadata: Metadata = {
  title: 'Your orders',
  description: 'Past Satija orders, receipts, and one-tap reorder.',
  robots: { index: false, follow: false },
};

export default function OrdersPage(): JSX.Element {
  return (
    <div className="pt-32 md:pt-44">
      <Container>
        <p className="font-mono text-[10px] uppercase tracking-[0.4em] text-saffron">Your orders</p>
        <h1 className="mt-3 font-display font-semibold tracking-tight text-cream text-display">
          Every plate, every receipt.
        </h1>

        <OrdersClient />
      </Container>
      <div className="h-24" />
    </div>
  );
}
