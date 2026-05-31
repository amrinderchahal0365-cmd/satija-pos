import type { Metadata } from 'next';
import Link from 'next/link';
import { Tag, Clock, Sparkles } from 'lucide-react';
import { Container } from '@/components/ui/Container';
import { Reveal } from '@/components/ui/Reveal';
import { Button } from '@/components/ui/Button';
import { CopyButtonClient } from './CopyButtonClient';

export const metadata: Metadata = {
  title: 'Offers',
  description: 'Live discounts, weekday combos, and seasonal experiences at Satija.',
};

const OFFERS = [
  {
    code: 'WELCOME150',
    title: 'First plate, on us.',
    description: '₹150 off your first online order over ₹500. New Satija accounts only — auto-applied at checkout.',
    badge: 'New diners',
    expires: 'No expiry',
    audience: null,
  },
  {
    code: 'WEEKDAYLUNCH',
    title: 'Weekday lunch combo.',
    description: 'Pasta + drink + brownie at ₹350, every Mon–Thu between 12:00 and 16:00.',
    badge: 'Mon – Thu',
    expires: 'Daily 12 — 16',
    audience: null,
  },
  {
    code: 'SATIJABDAY',
    title: 'Bento on your birthday.',
    description: 'Free Bento Cake 150G during your birthday week — verified by the loyalty profile.',
    badge: 'Loyalty',
    expires: 'Auto-applied',
    audience: 'Bronze tier and above',
  },
  {
    code: 'COMBO20',
    title: 'Family combos, 20% off.',
    description: '20% off any Family Combo every Friday. Stackable with loyalty points.',
    badge: 'Friday',
    expires: 'Fridays only',
    audience: null,
  },
];

export default function OffersPage(): JSX.Element {
  return (
    <article className="pt-32 md:pt-44">
      <Container>
        <Reveal>
          <p className="font-mono text-[10px] uppercase tracking-[0.4em] text-saffron">Offers</p>
          <h1 className="mt-4 font-display font-semibold leading-tight tracking-tight text-cream text-display max-w-3xl">
            Codes worth using.
          </h1>
          <p className="mt-5 max-w-2xl text-cream/65">
            All offers stack with your loyalty points unless noted. One code per order — pick the one that earns you the most.
          </p>
        </Reveal>

        <div className="mt-14 grid gap-6 md:grid-cols-2">
          {OFFERS.map((o) => (
            <Reveal key={o.code}>
              <article className="group flex h-full flex-col overflow-hidden rounded-3xl border border-white/8 bg-ink-soft transition hover:border-saffron/40">
                <div className="border-b border-white/8 p-7">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="inline-flex items-center gap-2 rounded-full bg-saffron/15 px-3 py-1 font-mono text-[10px] uppercase tracking-[0.3em] text-saffron">
                        <Sparkles size={10} aria-hidden="true" /> {o.badge}
                      </p>
                      <h2 className="mt-4 font-display text-2xl font-semibold text-cream">{o.title}</h2>
                    </div>
                    <Tag className="shrink-0 text-saffron/50" aria-hidden="true" />
                  </div>
                  <p className="mt-3 text-sm leading-relaxed text-cream/65">{o.description}</p>
                </div>
                <div className="flex items-center justify-between gap-4 p-7 pt-5">
                  <div>
                    <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-cream/50">Code</p>
                    <p className="mt-1 font-mono text-base font-semibold text-cream">{o.code}</p>
                    <p className="mt-1 inline-flex items-center gap-1.5 font-mono text-[10px] text-cream/45">
                      <Clock size={10} aria-hidden="true" /> {o.expires}
                    </p>
                  </div>
                  <CopyCodeButton code={o.code} />
                </div>
              </article>
            </Reveal>
          ))}
        </div>

        <div className="mt-16 flex justify-center">
          <Link href="/menu">
            <Button size="lg">Apply at checkout</Button>
          </Link>
        </div>
      </Container>

      <div className="h-24" />
    </article>
  );
}

function CopyCodeButton({ code }: { code: string }): JSX.Element {
  return <CopyButtonClient code={code} />;
}
