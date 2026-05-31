import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, Clock, Flame, Leaf, ShieldCheck } from 'lucide-react';
import { catalogApi, ApiClientError } from '@/lib/api-client';
import { Container } from '@/components/ui/Container';
import { Reveal } from '@/components/ui/Reveal';
import { formatPrice } from '@/lib/format';
import { ProductDetailActions } from './ProductDetailActions';

export const revalidate = 60;

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  try {
    const { slug } = await params;
    const product = await catalogApi.getProductBySlug(slug);
    return {
      title: product.name,
      description: product.shortDescription ?? product.description ?? `${product.name} — ${formatPrice(product.priceInPaise)}`,
      openGraph: {
        title: product.name,
        description: product.shortDescription ?? product.description ?? undefined,
        images: product.imageUrl ? [{ url: product.imageUrl }] : undefined,
      },
    };
  } catch {
    return { title: 'Menu' };
  }
}

export default async function ProductPage({ params }: PageProps): Promise<JSX.Element> {
  const { slug } = await params;

  let product;
  try {
    product = await catalogApi.getProductBySlug(slug);
  } catch (err) {
    if (err instanceof ApiClientError && err.status === 404) notFound();
    throw err;
  }

  const related = await loadRelated(product.category.slug, product.id);

  return (
    <article className="pt-28 md:pt-36">
      <Container className="pb-16 md:pb-24">
        <Link
          href="/menu"
          className="mb-10 inline-flex items-center gap-2 text-sm text-cream/55 hover:text-saffron"
        >
          <ArrowLeft size={14} aria-hidden="true" /> Back to menu
        </Link>

        <div className="grid gap-12 md:grid-cols-2">
          <div className="relative aspect-[4/5] overflow-hidden rounded-3xl border border-white/8 bg-ink-mute">
            {product.imageUrl ? (
              <Image
                src={product.imageUrl}
                alt={product.name}
                fill
                priority
                sizes="(min-width: 768px) 50vw, 100vw"
                className="object-cover"
              />
            ) : (
              <div className="grid h-full place-items-center bg-saffron-glow">
                <span className="font-display text-8xl text-saffron-glow opacity-50">
                  {product.name.slice(0, 2)}
                </span>
              </div>
            )}
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-ink/65 via-transparent to-transparent" />
          </div>

          <div>
            <Reveal>
              <p className="font-mono text-[10px] uppercase tracking-[0.4em] text-saffron">
                {product.category.name}
              </p>
              <h1 className="mt-4 font-display font-semibold leading-[1.05] tracking-tight text-cream text-display">
                {product.name}
              </h1>
              <p className="mt-6 font-display text-3xl text-cream">
                {formatPrice(product.priceInPaise)}
                <span className="ml-3 font-mono text-xs uppercase tracking-[0.2em] text-cream/45">
                  GST {product.isTaxInclusive ? 'incl.' : 'extra'} · {product.taxRate}%
                </span>
              </p>

              {product.description ? (
                <p className="mt-7 text-base leading-relaxed text-cream/70">{product.description}</p>
              ) : null}

              {product.servingNotes ? (
                <p className="mt-3 text-sm text-cream/50">{product.servingNotes}</p>
              ) : null}

              <div className="mt-8 flex flex-wrap gap-3">
                <Pill icon={<Clock size={14} aria-hidden="true" />}>{product.prepTimeMinutes} min prep</Pill>
                {product.isVeg ? <Pill icon={<Leaf size={14} aria-hidden="true" />} tone="olive">Vegetarian</Pill> : null}
                {product.isVegan ? <Pill tone="olive">Vegan</Pill> : null}
                {product.isGlutenFree ? <Pill tone="olive">Gluten-free</Pill> : null}
                {product.isSpicy ? <Pill icon={<Flame size={14} aria-hidden="true" />} tone="coral">Spicy {product.spicyLevel}/3</Pill> : null}
                {product.caloriesKcal ? <Pill>{product.caloriesKcal} kcal</Pill> : null}
              </div>

              {product.allergens.length > 0 ? (
                <div className="mt-8 rounded-xl border border-white/10 bg-ink-soft p-4">
                  <p className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.3em] text-saffron">
                    <ShieldCheck size={12} aria-hidden="true" /> Allergens
                  </p>
                  <p className="mt-2 text-sm text-cream/70">{product.allergens.join(', ')}</p>
                </div>
              ) : null}

              <div className="mt-10">
                <ProductDetailActions product={product} />
              </div>
            </Reveal>
          </div>
        </div>
      </Container>

      {related.length > 0 ? (
        <section className="border-t border-white/8 py-20" aria-labelledby="related-title">
          <Container>
            <h2 id="related-title" className="font-display text-3xl tracking-tight text-cream">
              You might also love
            </h2>
            <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {related.map((p) => (
                <Link
                  key={p.id}
                  href={`/menu/${p.slug}`}
                  className="group flex flex-col overflow-hidden rounded-2xl border border-white/8 bg-ink-soft transition hover:border-saffron/40"
                >
                  <div className="relative aspect-[4/3] overflow-hidden bg-ink-mute">
                    {p.imageUrl ? (
                      <Image src={p.imageUrl} alt={p.name} fill sizes="33vw" className="object-cover transition group-hover:scale-105" />
                    ) : (
                      <div className="grid h-full place-items-center bg-saffron-glow">
                        <span className="font-display text-4xl opacity-40">{p.name.slice(0, 2)}</span>
                      </div>
                    )}
                  </div>
                  <div className="p-5">
                    <p className="font-mono text-[10px] uppercase tracking-[0.25em] text-saffron">{p.category.name}</p>
                    <h3 className="mt-2 font-display text-lg text-cream">{p.name}</h3>
                    <p className="mt-2 font-mono text-sm text-cream/55">{formatPrice(p.priceInPaise)}</p>
                  </div>
                </Link>
              ))}
            </div>
          </Container>
        </section>
      ) : null}
    </article>
  );
}

async function loadRelated(categorySlug: string, excludeId: string) {
  try {
    const res = await catalogApi.listProducts({
      categorySlug,
      pageSize: 4,
      isAvailable: true,
      sort: 'popularity',
      dir: 'desc',
    });
    return res.data.filter((p) => p.id !== excludeId).slice(0, 3);
  } catch {
    return [];
  }
}

function Pill({
  children,
  icon,
  tone = 'neutral',
}: {
  children: React.ReactNode;
  icon?: React.ReactNode;
  tone?: 'neutral' | 'olive' | 'coral';
}): JSX.Element {
  const map = {
    neutral: 'border-white/12 bg-white/5 text-cream/75',
    olive: 'border-olive/25 bg-olive/10 text-olive',
    coral: 'border-coral/30 bg-coral/10 text-coral',
  } as const;
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs ${map[tone]}`}>
      {icon}
      {children}
    </span>
  );
}
