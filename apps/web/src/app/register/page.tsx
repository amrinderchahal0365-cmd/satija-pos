import type { Metadata } from 'next';
import Link from 'next/link';
import { Container } from '@/components/ui/Container';
import { RegisterForm } from './RegisterForm';

export const metadata: Metadata = {
  title: 'Create account',
  description: 'Create your Satija account — earn loyalty points from your first order.',
  robots: { index: false, follow: false },
};

interface PageProps {
  searchParams: Promise<{ next?: string }>;
}

export default async function RegisterPage({ searchParams }: PageProps): Promise<JSX.Element> {
  const { next } = await searchParams;
  return (
    <div className="grid min-h-[100svh] place-items-center px-6 py-32">
      <Container className="max-w-md">
        <p className="font-mono text-[10px] uppercase tracking-[0.4em] text-saffron">Join</p>
        <h1 className="mt-3 font-display text-4xl tracking-tight text-cream md:text-5xl">
          Earn your seat.
        </h1>
        <p className="mt-3 text-sm text-cream/65">
          Already a member? <Link href={`/login${next ? `?next=${encodeURIComponent(next)}` : ''}`} className="text-saffron hover:text-saffron-glow">Sign in</Link>.
        </p>

        <RegisterForm next={next} />
      </Container>
    </div>
  );
}
