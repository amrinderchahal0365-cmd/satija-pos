import type { Metadata } from 'next';
import Link from 'next/link';
import { Award, Gift, Sparkles, TrendingUp } from 'lucide-react';
import { Container } from '@/components/ui/Container';
import { Reveal } from '@/components/ui/Reveal';
import { Button } from '@/components/ui/Button';

export const metadata: Metadata = {
  title: 'Loyalty',
  description: 'Earn points, climb tiers, unlock seasonal experiences. Satija Loyalty.',
};

const TIERS = [
  { name: 'Bronze', threshold: '₹0',         perks: ['1 point per ₹10', 'Birthday Bento Cake 150G', 'Members-only newsletter'] },
  { name: 'Silver', threshold: '₹5,000',     perks: ['1.25× points', 'Free dessert every visit', 'Priority reservations'] },
  { name: 'Gold',   threshold: '₹20,000',    perks: ['1.5× points', 'Chef table once a quarter', 'Welcome drink on arrival'] },
  { name: 'Platinum', threshold: '₹1,00,000',perks: ['2× points', 'Reserved bay seating', 'Anniversary cake on the house', 'Direct line to host'] },
];

export default function LoyaltyPage(): JSX.Element {
  return (
    <article className="pt-32 md:pt-44">
      <Container>
        <Reveal>
          <p className="font-mono text-[10px] uppercase tracking-[0.4em] text-saffron">Loyalty</p>
          <h1 className="mt-4 font-display font-semibold leading-[0.95] tracking-tight text-cream text-hero max-w-4xl">
            Eat well. <span className="text-gradient-warm">Earn well.</span>
          </h1>
          <p className="mt-7 max-w-2xl text-lg text-cream/70">
            Every ₹10 you spend earns 1 Satija point. Points redeem 1:1 in rupees off any future order. Birthdays earn bonuses. Referrals earn double.
          </p>
          <div className="mt-9 flex flex-col gap-3 sm:flex-row">
            <Link href="/register"><Button size="lg">Join the program</Button></Link>
            <Link href="/menu"><Button size="lg" variant="secondary">Start earning</Button></Link>
          </div>
        </Reveal>
      </Container>

      <section className="mt-24 border-y border-white/8 py-20" aria-labelledby="how-title">
        <Container>
          <h2 id="how-title" className="font-display text-3xl tracking-tight text-cream md:text-4xl">
            How it works
          </h2>
          <div className="mt-12 grid gap-6 md:grid-cols-3">
            <Card icon={<Sparkles size={20} aria-hidden="true" />} title="Spend">
              Order online or dine in. Every ₹10 you spend earns 1 point — capped at 5,000 points per order.
            </Card>
            <Card icon={<TrendingUp size={20} aria-hidden="true" />} title="Climb">
              Lifetime spend lifts your tier. Higher tiers earn faster and unlock private experiences.
            </Card>
            <Card icon={<Gift size={20} aria-hidden="true" />} title="Redeem">
              Apply points at checkout. 100 points = ₹100 off. Stackable with active offers.
            </Card>
          </div>
        </Container>
      </section>

      <section className="py-20" aria-labelledby="tiers-title">
        <Container>
          <h2 id="tiers-title" className="font-display text-3xl tracking-tight text-cream md:text-4xl">
            Tiers
          </h2>
          <div className="mt-12 overflow-hidden rounded-3xl border border-white/8 bg-ink-soft">
            <table className="w-full border-collapse">
              <thead className="border-b border-white/8 text-left text-xs uppercase tracking-[0.2em] text-cream/55">
                <tr>
                  <th className="px-6 py-5 font-medium">Tier</th>
                  <th className="px-6 py-5 font-medium">Lifetime spend</th>
                  <th className="px-6 py-5 font-medium">Perks</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/8">
                {TIERS.map((t) => (
                  <tr key={t.name}>
                    <td className="px-6 py-6 align-top">
                      <span className="inline-flex items-center gap-2 font-display text-xl text-cream">
                        <Award size={16} className="text-saffron" aria-hidden="true" /> {t.name}
                      </span>
                    </td>
                    <td className="px-6 py-6 align-top font-mono text-base tabular-nums text-cream/75">
                      {t.threshold}
                    </td>
                    <td className="px-6 py-6 align-top text-sm text-cream/70">
                      <ul className="space-y-1.5">
                        {t.perks.map((p) => <li key={p}>· {p}</li>)}
                      </ul>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Container>
      </section>
    </article>
  );
}

function Card({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }): JSX.Element {
  return (
    <Reveal>
      <article className="rounded-3xl border border-white/8 bg-ink-soft p-7">
        <span className="grid h-11 w-11 place-items-center rounded-full bg-saffron/15 text-saffron">{icon}</span>
        <h3 className="mt-5 font-display text-xl text-cream">{title}</h3>
        <p className="mt-3 text-sm leading-relaxed text-cream/65">{children}</p>
      </article>
    </Reveal>
  );
}
