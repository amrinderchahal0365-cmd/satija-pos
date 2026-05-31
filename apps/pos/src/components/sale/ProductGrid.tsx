'use client';

import { useEffect, useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import type { CategoryResponse, ProductResponse } from '@satija/types';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Field';
import { cn } from '@/lib/cn';
import { formatPrice } from '@/lib/format';
import { withFreshToken } from '@/lib/auth';
import { api, ApiError } from '@/lib/api';
import { useCart } from '@/lib/cart';

export function ProductGrid(): JSX.Element {
  const [categories, setCategories] = useState<CategoryResponse[] | null>(null);
  const [products, setProducts] = useState<ProductResponse[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [active, setActive] = useState<string | null>(null);
  const [query, setQuery] = useState('');

  const add = useCart((s) => s.add);

  // Categories: load once.
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const res = await withFreshToken((token) => api.categories(token));
        if (!cancelled) setCategories(res.data);
      } catch (err) {
        if (!cancelled) setError(err instanceof ApiError ? err.body.message : 'Failed to load categories');
      }
    })();
    return () => { cancelled = true; };
  }, []);

  // Products: reload when category changes.
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    void (async () => {
      try {
        const res = await withFreshToken((token) =>
          api.products(token, { categorySlug: active ?? undefined, pageSize: 200 }),
        );
        if (!cancelled) setProducts(res.data);
      } catch (err) {
        if (!cancelled) setError(err instanceof ApiError ? err.body.message : 'Failed to load products');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [active]);

  const filtered = useMemo(() => {
    if (!query.trim()) return products;
    const q = query.trim().toLowerCase();
    return products.filter((p) => p.name.toLowerCase().includes(q));
  }, [products, query]);

  return (
    <section className="flex h-full flex-col">
      <header className="space-y-3 border-b border-line bg-canvas p-4">
        <div className="relative">
          <Search size={16} aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-dim" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search the menu…"
            className="pl-11"
          />
        </div>

        <nav aria-label="Categories" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
          <Chip active={active === null} onClick={() => setActive(null)}>All</Chip>
          {categories?.map((c) => (
            <Chip key={c.id} active={active === c.slug} onClick={() => setActive(c.slug)}>
              {c.name}
              {typeof c.productCount === 'number' ? (
                <span className={cn('ml-2 font-mono text-[10px] tabular-nums', active === c.slug ? 'text-canvas/70' : 'text-ink-dim')}>
                  {c.productCount}
                </span>
              ) : null}
            </Chip>
          ))}
        </nav>
      </header>

      <div className="flex-1 overflow-y-auto p-4">
        {error ? (
          <div className="rounded-xl border border-bad/30 bg-bad/10 p-4 text-sm text-bad">
            {error}
            <Button variant="ghost" size="sm" className="ml-3" onClick={() => setActive(active)}>Retry</Button>
          </div>
        ) : null}

        {loading ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {Array.from({ length: 12 }).map((_, i) => <div key={i} className="skeleton h-24 rounded-xl" />)}
          </div>
        ) : filtered.length === 0 ? (
          <div className="grid place-items-center py-16 text-center text-ink-dim">
            <p>No products match your search.</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {filtered.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => add(p, 1)}
                disabled={!p.isAvailable}
                className={cn(
                  'flex flex-col items-start gap-1 rounded-xl border bg-surface p-3 text-left transition',
                  'min-h-[5.5rem] active:scale-[0.99]',
                  p.isAvailable
                    ? 'border-line hover:border-brand/60 hover:bg-elev'
                    : 'border-line/60 opacity-40',
                )}
                aria-label={`Add ${p.name} ${formatPrice(p.priceInPaise)}`}
              >
                <span className="line-clamp-2 text-sm font-medium leading-tight">{p.name}</span>
                <span className="mt-auto font-mono text-sm tabular-nums text-brand-soft">
                  {formatPrice(p.priceInPaise)}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

function Chip({
  active, onClick, children,
}: { active: boolean; onClick: () => void; children: React.ReactNode }): JSX.Element {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        'inline-flex shrink-0 items-center rounded-full border px-4 py-2 text-sm transition-colors',
        active
          ? 'border-brand bg-brand text-canvas'
          : 'border-line bg-surface text-ink-muted hover:text-ink',
      )}
    >
      {children}
    </button>
  );
}
