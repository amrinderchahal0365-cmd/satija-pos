import Link from 'next/link';
import { Mail, MapPin, Phone } from 'lucide-react';
import { Container } from '@/components/ui/Container';
import { NAV, SITE } from '@/lib/site';

export function Footer(): JSX.Element {
  return (
    <footer className="relative z-10 mt-24 border-t border-white/8 bg-ink-soft pt-16 pb-10">
      <Container>
        <div className="grid gap-12 md:grid-cols-4">
          <div className="md:col-span-2">
            <p className="font-display text-3xl tracking-tight text-cream">{SITE.name}</p>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-cream/65">
              {SITE.description}
            </p>
            <div className="mt-7 space-y-3 text-sm text-cream/70">
              <p className="flex items-center gap-2.5"><MapPin size={14} aria-hidden="true" /> {SITE.address}</p>
              <p className="flex items-center gap-2.5"><Phone size={14} aria-hidden="true" /> {SITE.phone}</p>
              <p className="flex items-center gap-2.5"><Mail size={14} aria-hidden="true" /> {SITE.email}</p>
            </div>
          </div>

          <div>
            <p className="mb-4 font-mono text-[10px] uppercase tracking-[0.32em] text-saffron">Explore</p>
            <ul className="space-y-2.5">
              {NAV.map((item) => (
                <li key={item.href}>
                  <Link href={item.href} className="text-sm text-cream/70 transition hover:text-cream">
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <p className="mb-4 font-mono text-[10px] uppercase tracking-[0.32em] text-saffron">Hours</p>
            <ul className="space-y-2.5 text-sm text-cream/70">
              {SITE.hours.map((h) => (
                <li key={h.day}>
                  <span className="block text-cream">{h.day}</span>
                  <span className="font-mono tabular-nums text-xs text-cream/55">
                    {h.open} – {h.close}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-14 flex flex-col items-start justify-between gap-4 border-t border-white/8 pt-8 text-xs text-cream/45 md:flex-row md:items-center">
          <p>© {new Date().getFullYear()} {SITE.name}. All rights reserved.</p>
          <p className="font-mono tracking-wider">Crafted with care · Built with Next.js + Three.js</p>
        </div>
      </Container>
    </footer>
  );
}
