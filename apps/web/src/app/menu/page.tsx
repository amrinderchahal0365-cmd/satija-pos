import type { Metadata } from 'next';
import Link from 'next/link';
import { catalogApi, ApiClientError } from '@/lib/api-client';
import { Container } from '@/components/ui/Container';
import { Button } from '@/components/ui/Button';
import { Reveal } from '@/components/ui/Reveal';
import { ProductCard } from '@/components/menu/ProductCard';
import { CategoryFilter } from '@/components/menu/CategoryFilter';

export const revalidate = 60;

export const metadata: Metadata = {
  title: 'Menu',
  description:
    'Wood-fired pizzas, hand-tossed pastas, slow-baked cakes, and signature combos — every dish on the Satija menu.',
};

interface PageProps {
  searchParams: Promise<{ category?: string; q?: string; page?: string }>;
}

export default async function MenuPage({ searchParams }: PageProps): Promise<JSX.Element> {
  const sp = await searchParams;
  const page = Number(sp.page ?? '1') || 1;

  let categories;
  let products;
  let error: string | null = null;

  try {
    [categories, products] = await Promise.all([
      catalogApi.listCategories({ pageSize: 50, isActive: true }),
      catalogApi.listProducts({
        pageSize: 24,
        page,
        categorySlug: sp.category,
        q: sp.q,
        isAvailable: true,
        sort: 'popularity',
        dir: 'desc',
      }),
    ]);
  } catch (err) {
    error = err instanceof ApiClientError ? err.body.message : 'Could not load menu';
    return <MenuErrorState error={error} />;
  }

  return (
    <>
      <header className="relative pt-32 pb-12 md:pt-44 md:pb-16">
        <Container>
          <Reveal>
            <p className="font-mono text-[10px] uppercase tracking-[0.4em] text-saffron">Menu</p>
            <h1 className="mt-4 font-display font-semibold tracking-tight text-cream text-display">
              The full kitchen, in one scroll.
            </h1>
            <p className="mt-5 max-w-2xl text-base text-cream/65">
              {products.pagination.totalCount} dishes across {categories.data.length} collections.
              Every price is GST-inclusive. Every plate is served warm.
            </p>
          </Reveal>
        </Container>
      </header>

      <Container className="pb-8">
        <CategoryFilter categories={categories.data} />
      </Container>

      <Container className="pb-24">
        {products.data.length === 0 ? (
          <EmptyState />
        ) : (
          <>
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {products.data.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>

            <Pagination
              page={products.pagination.page}
              totalPages={products.pagination.totalPages}
              category={sp.category}
              q={sp.q}
            />
          </>
        )}
      </Container>
    </>
  );
}

function EmptyState(): JSX.Element {
  return (
    <div className="grid place-items-center rounded-3xl border border-white/8 bg-ink-soft py-24 text-center">
      <div>
        <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-saffron">Empty</p>
        <h2 className="mt-3 font-display text-3xl text-cream">No dishes match.</h2>
        <p className="mt-2 text-sm text-cream/55">Try a different category or clear the search.</p>
        <Link href="/menu" className="mt-6 inline-block">
          <Button variant="secondary">Reset filters</Button>
        </Link>
      </div>
    </div>
  );
}

function Pagination({
  page,
  totalPages,
  category,
  q,
}: {
  page: number;
  totalPages: number;
  category?: string;
  q?: string;
}): JSX.Element | null {
  if (totalPages <= 1) return null;
  const buildHref = (p: number) => {
    const sp = new URLSearchParams();
    if (category) sp.set('category', category);
    if (q) sp.set('q', q);
    if (p > 1) sp.set('page', String(p));
    return sp.size ? `/menu?${sp.toString()}` : '/menu';
  };
  return (
    <nav aria-label="Pagination" className="mt-14 flex items-center justify-center gap-3">
      {page > 1 ? (
        <Link href={buildHref(page - 1)}><Button variant="secondary" size="sm">Previous</Button></Link>
      ) : null}
      <span className="font-mono text-xs tabular-nums text-cream/55">
        Page {page} of {totalPages}
      </span>
      {page < totalPages ? (
        <Link href={buildHref(page + 1)}><Button variant="secondary" size="sm">Next</Button></Link>
      ) : null}
    </nav>
  );
}

function MenuErrorState({ error }: { error: string }): JSX.Element {
  return (
    <Container className="py-40 text-center">
      <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-coral">Service unavailable</p>
      <h1 className="mt-4 font-display text-4xl text-cream">The kitchen is offline.</h1>
      <p className="mt-3 max-w-xl mx-auto text-cream/65">
        We couldn&apos;t reach the menu service ({error}). Please refresh in a moment.
      </p>
    </Container>
  );
}
