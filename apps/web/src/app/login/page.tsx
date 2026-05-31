import type { Metadata } from 'next';
import Link from 'next/link';
import { Container } from '@/components/ui/Container';
import { LoginForm } from './LoginForm';

export const metadata: Metadata = {
  title: 'Sign in',
  description: 'Sign in to your Satija account.',
  robots: { index: false, follow: false },
};

interface PageProps {
  searchParams: Promise<{ next?: string }>;
}

export default async function LoginPage({ searchParams }: PageProps): Promise<JSX.Element> {
  const { next } = await searchParams;
  return (
    <div className="grid min-h-[100svh] place-items-center px-6 py-32">
      <Container className="max-w-md">
        <p className="font-mono text-[10px] uppercase tracking-[0.4em] text-saffron">Sign in</p>
        <h1 className="mt-3 font-display text-4xl tracking-tight text-cream md:text-5xl">
          Welcome back.
        </h1>
        <p className="mt-3 text-sm text-cream/65">
          Or <Link href={`/register${next ? `?next=${encodeURIComponent(next)}` : ''}`} className="text-saffron hover:text-saffron-glow">create your Satija account</Link>.
        </p>

        <LoginForm next={next} />
      </Container>
    </div>
  );
}
