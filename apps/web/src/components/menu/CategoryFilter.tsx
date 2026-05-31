'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import type { CategoryResponse } from '@satija/types';
import { cn } from '@/lib/cn';

export function CategoryFilter({ categories }: { categories: CategoryResponse[] }): JSX.Element {
  const params = useSearchParams();
  const active = params.get('category');

  function buildHref(slug: string | null): string {
    const sp = new URLSearchParams(params.toString());
    if (slug) sp.set('category', slug);
    else sp.delete('category');
    sp.delete('page');
    return sp.size ? `/menu?${sp.toString()}` : '/menu';
  }

  return (
    <nav aria-label="Filter by category" className="flex gap-2 overflow-x-auto pb-2 -mx-6 px-6">
      <FilterChip href={buildHref(null)} active={!active}>
        All
      </FilterChip>
      {categories.map((c) => (
        <FilterChip
          key={c.id}
          href={buildHref(c.slug)}
          active={active === c.slug}
          count={c.productCount}
        >
          {c.name}
        </FilterChip>
      ))}
    </nav>
  );
}

function FilterChip({
  href,
  active,
  count,
  children,
}: {
  href: string;
  active: boolean;
  count?: number;
  children: React.ReactNode;
}): JSX.Element {
  return (
    <Link
      href={href}
      scroll={false}
      className={cn(
        'inline-flex shrink-0 items-center gap-2 rounded-full border px-4 py-2 text-sm transition-colors',
        active
          ? 'border-saffron bg-saffron text-ink'
          : 'border-white/12 bg-transparent text-cream/70 hover:border-white/30 hover:text-cream',
      )}
    >
      {children}
      {typeof count === 'number' ? (
        <span className={cn('font-mono text-[10px] tabular-nums', active ? 'text-ink/70' : 'text-cream/40')}>
          {count}
        </span>
      ) : null}
    </Link>
  );
}
