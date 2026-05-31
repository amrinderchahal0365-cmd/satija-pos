import type { Metadata } from 'next';
import { Container } from '@/components/ui/Container';
import { CheckoutClient } from './CheckoutClient';
import { branchesApi } from '@/lib/api-client';

export const metadata: Metadata = {
  title: 'Checkout',
  description: 'Review your order and pay securely.',
  robots: { index: false, follow: false },
};

export default async function CheckoutPage(): Promise<JSX.Element> {
  // Fetch the active branches server-side so the picker has data on first paint.
  let branches: Array<{ id: string; name: string; slug: string; gstNumber: string | null }> = [];
  try {
    const res = await branchesApi.list();
    branches = res.data.map((b) => ({
      id: b.id,
      name: b.name,
      slug: b.slug,
      gstNumber: b.gstNumber,
    }));
  } catch {
    // Server is offline; the client will surface a friendly error.
  }

  return (
    <div className="pt-32 md:pt-40">
      <Container>
        <p className="font-mono text-[10px] uppercase tracking-[0.4em] text-saffron">Checkout</p>
        <h1 className="mt-3 font-display font-semibold tracking-tight text-cream text-display">
          Almost there.
        </h1>
        <p className="mt-3 max-w-xl text-cream/65">
          Review your basket, apply any code, and complete payment. GST is calculated server-side and itemised on your invoice.
        </p>

        <CheckoutClient branches={branches} />
      </Container>
      <div className="h-24" />
    </div>
  );
}
