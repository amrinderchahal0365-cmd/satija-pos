import type { Metadata } from 'next';
import { Container } from '@/components/ui/Container';
import { OrderTrackingClient } from './OrderTrackingClient';

export const metadata: Metadata = {
  title: 'Order tracking',
  description: 'Live status of your Satija order — from queued to served.',
  robots: { index: false, follow: false },
};

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function OrderTrackingPage({ params }: PageProps): Promise<JSX.Element> {
  const { id } = await params;
  return (
    <div className="pt-32 md:pt-44">
      <Container>
        <p className="font-mono text-[10px] uppercase tracking-[0.4em] text-saffron">Order</p>
        <h1 className="mt-4 font-display font-semibold leading-tight tracking-tight text-cream text-display">
          Live from the kitchen.
        </h1>
        <p className="mt-4 max-w-xl text-sm text-cream/55">
          Order ID: <span className="font-mono tabular-nums text-cream/75">{id}</span>
        </p>
        <OrderTrackingClient orderId={id} />
      </Container>
      <div className="h-24" />
    </div>
  );
}
