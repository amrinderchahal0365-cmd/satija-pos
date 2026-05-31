import type { Metadata } from 'next';
import { Container } from '@/components/ui/Container';
import { Reveal } from '@/components/ui/Reveal';

export const metadata: Metadata = {
  title: 'About',
  description: 'The story behind Satija — a kitchen that thinks in scenes.',
};

const VALUES = [
  {
    label: '01',
    title: 'Made by hand, every shift.',
    body: 'Our pizzaiolos hand-roll every base. Our pastry team folds laminated dough at 4 a.m. No prefab, no frozen shortcuts.',
  },
  {
    label: '02',
    title: 'Sourced within reach.',
    body: 'Vegetables from a 60-km radius. Cheeses from artisanal Indian creameries. Spices from family farms in Kerala and Punjab.',
  },
  {
    label: '03',
    title: 'Plated like cinema.',
    body: 'Every dish is composed for two senses first — sight and smell. Taste should be the third reveal, not the only one.',
  },
  {
    label: '04',
    title: 'Served with rehearsal.',
    body: 'Our service team rehearses every menu change like an opening night. The right water temperature. The right pause.',
  },
];

export default function AboutPage(): JSX.Element {
  return (
    <article>
      <header className="pt-32 pb-16 md:pt-44">
        <Container>
          <Reveal>
            <p className="font-mono text-[10px] uppercase tracking-[0.4em] text-saffron">About</p>
            <h1 className="mt-4 font-display font-semibold leading-[0.95] tracking-tight text-cream text-hero max-w-4xl">
              A kitchen that thinks in <span className="text-gradient-warm">scenes.</span>
            </h1>
            <p className="mt-8 max-w-2xl text-lg leading-relaxed text-cream/70">
              Satija opened in 2024 with a single idea: every plate should land like the opening shot of a film.
              We&apos;re a New Delhi flagship serving wood-fired pizzas, hand-tossed pastas, and slow-baked cakes
              — built around the rhythm of a director&apos;s cut, not a menu card.
            </p>
          </Reveal>
        </Container>
      </header>

      <section className="border-y border-white/8 py-16">
        <Container>
          <div className="grid gap-10 md:grid-cols-3">
            <Stat number="2024" label="Founded" />
            <Stat number="14" label="Menu collections" />
            <Stat number="5★" label="Zomato avg." />
          </div>
        </Container>
      </section>

      <section className="py-24">
        <Container>
          <div className="grid gap-12 md:grid-cols-2">
            {VALUES.map((v) => (
              <Reveal key={v.label}>
                <article className="rounded-3xl border border-white/8 bg-ink-soft p-8">
                  <p className="font-mono text-[10px] uppercase tracking-[0.4em] text-saffron">{v.label}</p>
                  <h2 className="mt-3 font-display text-2xl font-semibold text-cream">{v.title}</h2>
                  <p className="mt-4 leading-relaxed text-cream/65">{v.body}</p>
                </article>
              </Reveal>
            ))}
          </div>
        </Container>
      </section>
    </article>
  );
}

function Stat({ number, label }: { number: string; label: string }): JSX.Element {
  return (
    <div>
      <p className="font-display text-5xl text-cream">{number}</p>
      <p className="mt-2 font-mono text-[10px] uppercase tracking-[0.3em] text-cream/50">{label}</p>
    </div>
  );
}
