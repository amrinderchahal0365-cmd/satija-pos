import type { Metadata } from 'next';
import { Container } from '@/components/ui/Container';
import { AccountClient } from './AccountClient';

export const metadata: Metadata = {
  title: 'Account',
  description: 'Your Satija profile, orders, and loyalty.',
};

export default function AccountPage(): JSX.Element {
  return (
    <div className="pt-32 md:pt-44">
      <Container>
        <p className="font-mono text-[10px] uppercase tracking-[0.4em] text-saffron">Account</p>
        <h1 className="mt-4 font-display font-semibold leading-tight tracking-tight text-cream text-display">
          Your table at Satija.
        </h1>
        <AccountClient />
      </Container>
      <div className="h-24" />
    </div>
  );
}
