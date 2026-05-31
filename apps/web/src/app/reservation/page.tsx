import type { Metadata } from 'next';
import { Container } from '@/components/ui/Container';
import { Reveal } from '@/components/ui/Reveal';
import { ReservationForm } from './ReservationForm';

export const metadata: Metadata = {
  title: 'Reservations',
  description: 'Reserve a table at Satija — instant confirmation, holiday-aware availability.',
};

export default function ReservationPage(): JSX.Element {
  return (
    <article className="pt-32 md:pt-44">
      <Container>
        <Reveal>
          <p className="font-mono text-[10px] uppercase tracking-[0.4em] text-saffron">Reservations</p>
          <h1 className="mt-4 font-display font-semibold leading-tight tracking-tight text-cream text-display">
            Hold a seat at the table.
          </h1>
          <p className="mt-5 max-w-2xl text-cream/65">
            Up to 90 minutes per booking. Parties larger than 8 — please use Contact so our coordinator can host you properly.
          </p>
        </Reveal>

        <div className="mt-14 grid gap-12 md:grid-cols-[1fr_1.2fr]">
          <Reveal>
            <div className="rounded-3xl border border-white/8 bg-ink-soft p-8">
              <p className="font-mono text-[10px] uppercase tracking-[0.4em] text-saffron">Good to know</p>
              <ul className="mt-5 space-y-3 text-sm leading-relaxed text-cream/70">
                <li>Lunch slots: 11:30 — 15:00</li>
                <li>Dinner slots: 18:30 — 23:00</li>
                <li>Outdoor seating available on request</li>
                <li>Birthday cakes — order 24 hours ahead</li>
                <li>We hold tables for 15 minutes past your time</li>
              </ul>
            </div>
          </Reveal>
          <Reveal delay={120}>
            <ReservationForm />
          </Reveal>
        </div>
      </Container>

      <div className="h-24" />
    </article>
  );
}
