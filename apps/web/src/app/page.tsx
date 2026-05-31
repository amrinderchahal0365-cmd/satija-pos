import Link from 'next/link';
import { ArrowRight, Sparkles, Star } from 'lucide-react';
import { catalogApi } from '@/lib/api-client';
import { Container } from '@/components/ui/Container';
import { Button } from '@/components/ui/Button';
import { Reveal } from '@/components/ui/Reveal';
import { ProductCard } from '@/components/menu/ProductCard';
import HeroSceneMount from '@/components/cinematic/HeroSceneMount';
import type { ProductResponse } from '@satija/types';

export const revalidate = 60;

async function loadFeatured(): Promise<{ featured: ProductResponse[]; sweet: ProductResponse[] }> {
  try {
    const [featured, sweet] = await Promise.all([
      catalogApi.listProducts({ pageSize: 6, sort: 'popularity', dir: 'desc' }),
      catalogApi.listProducts({ pageSize: 3, categorySlug: 'pastries', sort: 'name', dir: 'asc' }),
    ]);
    return { featured: featured.data, sweet: sweet.data };
  } catch {
    return { featured: [], sweet: [] };
  }
}

export default async function HomePage(): Promise<JSX.Element> {
  const { featured, sweet } = await loadFeatured();

  return (
    <>
      {/* Cinematic 3D backdrop */}
      <div className="vignette grain pointer-events-none fixed inset-0 -z-10" aria-hidden="true">
        <HeroSceneMount />
      </div>

      {/* HERO */}
      <section
        id="hero"
        aria-labelledby="hero-title"
        className="relative flex min-h-[100svh] flex-col items-center justify-center px-6 text-center"
      >
        <Reveal>
          <p className="font-mono text-xs uppercase tracking-[0.4em] text-saffron">
            Vol. 01 — Cinematic Kitchen
          </p>
        </Reveal>
        <Reveal delay={120}>
          <h1
            id="hero-title"
            className="mt-6 font-display font-semibold leading-[0.95] tracking-tight text-cream text-hero max-w-5xl"
          >
            Where every plate <br className="hidden md:block" />
            is a <span className="text-gradient-warm">moment.</span>
          </h1>
        </Reveal>
        <Reveal delay={240}>
          <p className="mt-8 max-w-xl text-base text-cream/70 md:text-lg">
            Wood-fired pizzas. Slow-baked cakes. Hand-tossed pastas. Crafted in our New Delhi flagship,
            served with the precision of cinema and the warmth of home.
          </p>
        </Reveal>
        <Reveal delay={360}>
          <div className="mt-10 flex flex-col gap-3 sm:flex-row">
            <Link href="/menu">
              <Button size="lg">
                Explore the menu
                <ArrowRight size={18} aria-hidden="true" />
              </Button>
            </Link>
            <Link href="/reservation">
              <Button size="lg" variant="secondary">Reserve a table</Button>
            </Link>
          </div>
        </Reveal>

        <Reveal delay={520}>
          <div
            className="mt-20 flex flex-col items-center font-mono text-[10px] uppercase tracking-[0.3em] text-cream/40"
            aria-hidden="true"
          >
            <span>Scroll</span>
            <span className="mt-3 h-10 w-px bg-gradient-to-b from-cream/60 to-transparent" />
          </div>
        </Reveal>
      </section>

      {/* STATS / TRUST */}
      <section className="relative below-fold py-24" aria-labelledby="stats-title">
        <Container>
          <h2 id="stats-title" className="sr-only">By the numbers</h2>
          <div className="grid grid-cols-2 gap-8 border-y border-white/10 py-16 md:grid-cols-4">
            <Stat value="14" label="Menu collections" />
            <Stat value="93" label="Signature dishes" />
            <Stat value="4.9" label="Avg. review" icon={<Star size={14} aria-hidden="true" />} />
            <Stat value="60s" label="Server-rendered cache" />
          </div>
        </Container>
      </section>

      {/* FEATURED */}
      {featured.length > 0 ? (
        <section id="featured" aria-labelledby="featured-title" className="relative below-fold py-24">
          <Container>
            <Reveal className="mb-14 max-w-2xl">
              <p className="font-mono text-[10px] uppercase tracking-[0.4em] text-saffron">
                Most loved
              </p>
              <h2 id="featured-title" className="mt-3 font-display font-semibold tracking-tight text-cream text-display">
                Tonight&apos;s favourites
              </h2>
              <p className="mt-4 text-base text-cream/65">
                A live cut from the kitchen line — most-ordered plates this week, refreshed every minute.
              </p>
            </Reveal>
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {featured.map((p, i) => (
                <ProductCard key={p.id} product={p} eager={i < 3} />
              ))}
            </div>
            <div className="mt-12 flex justify-center">
              <Link href="/menu">
                <Button variant="secondary" size="lg">
                  Browse the full menu
                  <ArrowRight size={18} aria-hidden="true" />
                </Button>
              </Link>
            </div>
          </Container>
        </section>
      ) : null}

      {/* STORY */}
      <section className="relative below-fold py-24" aria-labelledby="story-title">
        <Container>
          <div className="grid items-center gap-12 md:grid-cols-2">
            <Reveal>
              <p className="font-mono text-[10px] uppercase tracking-[0.4em] text-saffron">Our story</p>
              <h2 id="story-title" className="mt-3 font-display font-semibold leading-tight text-cream text-display">
                A kitchen that thinks <br className="hidden lg:block" />in <em className="not-italic text-gradient-warm">scenes</em>.
              </h2>
              <p className="mt-6 text-base leading-relaxed text-cream/65">
                Satija was born from a simple obsession: every plate should land like the opening shot of a film.
                We treat each ingredient like a character, each course like an arc, each table like a private screening.
              </p>
              <p className="mt-4 text-base leading-relaxed text-cream/65">
                Our pastry chefs bake from 4 a.m. Our pizzaiolos hand-roll every base. Our service team rehearses
                like an ensemble cast. The result is food that doesn&apos;t just feed — it stays with you.
              </p>
              <Link href="/about" className="mt-8 inline-flex items-center gap-2 font-mono text-xs uppercase tracking-[0.3em] text-saffron hover:text-saffron-glow">
                Read the full story <ArrowRight size={14} aria-hidden="true" />
              </Link>
            </Reveal>
            <Reveal delay={120}>
              <div className="relative aspect-[4/5] overflow-hidden rounded-3xl border border-white/8 bg-ink-mute shadow-card">
                <div className="absolute inset-0 bg-gradient-to-br from-saffron/20 via-coral/10 to-transparent" />
                <div className="absolute bottom-6 left-6 right-6 rounded-2xl border border-white/12 bg-ink/70 p-6 backdrop-blur-md">
                  <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-saffron">Chef&apos;s note</p>
                  <p className="mt-3 font-display text-xl leading-snug text-cream">
                    &ldquo;A great dish is a 90-second short film on a plate.&rdquo;
                  </p>
                  <p className="mt-3 text-xs text-cream/55">— Anil S., Executive Chef</p>
                </div>
              </div>
            </Reveal>
          </div>
        </Container>
      </section>

      {/* SWEET BAKERY TEASER */}
      {sweet.length > 0 ? (
        <section className="relative below-fold py-24" aria-labelledby="sweet-title">
          <Container>
            <Reveal className="mb-12 max-w-2xl">
              <p className="font-mono text-[10px] uppercase tracking-[0.4em] text-saffron">From the bakery</p>
              <h2 id="sweet-title" className="mt-3 font-display font-semibold tracking-tight text-cream text-display">
                Slow-baked, daily.
              </h2>
            </Reveal>
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-3">
              {sweet.map((p, i) => (
                <ProductCard key={p.id} product={p} eager={i === 0} />
              ))}
            </div>
          </Container>
        </section>
      ) : null}

      {/* CTA */}
      <section className="relative below-fold py-24" aria-labelledby="cta-title">
        <Container>
          <div className="relative overflow-hidden rounded-3xl border border-saffron/25 bg-gradient-to-br from-saffron/15 via-ink-soft to-coral/10 p-10 text-center md:p-16">
            <Sparkles size={28} className="mx-auto text-saffron" aria-hidden="true" />
            <Reveal>
              <h2 id="cta-title" className="mt-6 font-display font-semibold leading-tight text-cream text-display">
                Earn your seat at the table.
              </h2>
              <p className="mt-4 text-base text-cream/70">
                Join Satija Loyalty — birthday cake on us, points on every visit, members-only specials.
              </p>
              <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
                <Link href="/register"><Button size="lg">Create your account</Button></Link>
                <Link href="/loyalty"><Button size="lg" variant="ghost">How loyalty works</Button></Link>
              </div>
            </Reveal>
          </div>
        </Container>
      </section>
    </>
  );
}

function Stat({ value, label, icon }: { value: string; label: string; icon?: React.ReactNode }): JSX.Element {
  return (
    <div className="text-center">
      <p className="flex items-center justify-center gap-2 font-display text-4xl text-cream md:text-5xl">
        {icon}{value}
      </p>
      <p className="mt-3 font-mono text-[10px] uppercase tracking-[0.3em] text-cream/55">{label}</p>
    </div>
  );
}
