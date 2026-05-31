import type { Metadata } from 'next';
import { Mail, MapPin, Phone } from 'lucide-react';
import { Container } from '@/components/ui/Container';
import { Reveal } from '@/components/ui/Reveal';
import { ContactForm } from './ContactForm';
import { SITE } from '@/lib/site';

export const metadata: Metadata = {
  title: 'Contact',
  description: 'Reach the Satija flagship — phone, email, hours, and a quick message form.',
};

export default function ContactPage(): JSX.Element {
  return (
    <article className="pt-32 md:pt-44">
      <Container>
        <Reveal>
          <p className="font-mono text-[10px] uppercase tracking-[0.4em] text-saffron">Contact</p>
          <h1 className="mt-4 font-display font-semibold leading-tight tracking-tight text-cream text-display">
            Send a message, drop in, or call.
          </h1>
          <p className="mt-5 max-w-2xl text-cream/65">
            We answer most messages inside an hour during service. For private events, mention &ldquo;event&rdquo; in the subject and our coordinator will follow up directly.
          </p>
        </Reveal>

        <div className="mt-14 grid gap-12 md:grid-cols-[1fr_1.4fr]">
          <Reveal>
            <ul className="space-y-7">
              <ContactRow icon={<MapPin size={16} aria-hidden="true" />} label="Visit">
                {SITE.address}
              </ContactRow>
              <ContactRow icon={<Phone size={16} aria-hidden="true" />} label="Call">
                <a href={`tel:${SITE.phone.replace(/\s/g, '')}`} className="hover:text-saffron">{SITE.phone}</a>
              </ContactRow>
              <ContactRow icon={<Mail size={16} aria-hidden="true" />} label="Email">
                <a href={`mailto:${SITE.email}`} className="hover:text-saffron">{SITE.email}</a>
              </ContactRow>
              <ContactRow label="Hours">
                <ul className="space-y-1 font-mono text-sm tabular-nums text-cream/70">
                  {SITE.hours.map((h) => (
                    <li key={h.day}><span className="text-cream">{h.day}</span> · {h.open}–{h.close}</li>
                  ))}
                </ul>
              </ContactRow>
            </ul>
          </Reveal>

          <Reveal delay={120}>
            <ContactForm />
          </Reveal>
        </div>
      </Container>

      <section className="mt-24 pb-20">
        <Container>
          <div className="overflow-hidden rounded-3xl border border-white/8 bg-ink-soft">
            <iframe
              title="Map to Satija flagship"
              src="https://www.openstreetmap.org/export/embed.html?bbox=77.218%2C28.626%2C77.231%2C28.638&amp;layer=mapnik"
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              className="h-[420px] w-full"
            />
          </div>
        </Container>
      </section>
    </article>
  );
}

function ContactRow({
  icon,
  label,
  children,
}: {
  icon?: React.ReactNode;
  label: string;
  children: React.ReactNode;
}): JSX.Element {
  return (
    <li>
      <p className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.3em] text-saffron">
        {icon}{label}
      </p>
      <div className="mt-2 text-base text-cream">{children}</div>
    </li>
  );
}
