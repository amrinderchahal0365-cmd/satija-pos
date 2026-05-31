'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Menu, ShoppingBag, User, X } from 'lucide-react';
import { cn } from '@/lib/cn';
import { NAV, SITE } from '@/lib/site';
import { useCart, selectItemCount } from '@/lib/cart-store';
import { useAuth } from '@/lib/auth-store';

export function Header(): JSX.Element {
  const pathname = usePathname();
  const itemCount = useCart(selectItemCount);
  const openCart = useCart((s) => s.open);
  const user = useAuth((s) => s.user);

  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    addEventListener('scroll', onScroll, { passive: true });
    return () => removeEventListener('scroll', onScroll);
  }, []);

  // Close mobile sheet on route change
  useEffect(() => setOpen(false), [pathname]);

  return (
    <header
      className={cn(
        'fixed inset-x-0 top-0 z-40 transition-[background,backdrop-filter,border-color] duration-300',
        scrolled
          ? 'border-b border-white/8 bg-ink/85 backdrop-blur-xl'
          : 'border-b border-transparent bg-transparent',
      )}
    >
      <nav
        aria-label="Primary"
        className="mx-auto flex h-16 w-full max-w-7xl items-center justify-between px-6 md:h-20 md:px-10"
      >
        <Link
          href="/"
          className="font-display text-xl tracking-[0.18em] uppercase text-cream"
          aria-label={`${SITE.name} home`}
        >
          {SITE.name}
        </Link>

        <ul className="hidden items-center gap-8 lg:flex">
          {NAV.map((item) => {
            const active = pathname === item.href || (item.href !== '/' && pathname.startsWith(item.href));
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className={cn(
                    'text-sm font-medium tracking-wide transition-colors',
                    active ? 'text-saffron' : 'text-cream/70 hover:text-cream',
                  )}
                >
                  {item.label}
                </Link>
              </li>
            );
          })}
        </ul>

        <div className="flex items-center gap-2">
          <Link
            href={user ? '/account' : '/login'}
            className="hidden h-10 w-10 items-center justify-center rounded-full border border-white/12 text-cream/80 transition hover:bg-white/8 hover:text-cream sm:inline-flex"
            aria-label={user ? 'Account' : 'Sign in'}
          >
            <User size={16} aria-hidden="true" />
          </Link>

          <button
            type="button"
            onClick={openCart}
            className="relative inline-flex h-10 items-center gap-2 rounded-full border border-white/12 px-3.5 text-sm text-cream transition hover:bg-white/8"
            aria-label={`Open cart with ${itemCount} item${itemCount === 1 ? '' : 's'}`}
          >
            <ShoppingBag size={16} aria-hidden="true" />
            <span className="font-mono text-xs tabular-nums">{itemCount}</span>
          </button>

          <button
            type="button"
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/12 lg:hidden"
            onClick={() => setOpen((o) => !o)}
            aria-label="Toggle menu"
            aria-expanded={open}
            aria-controls="mobile-nav"
          >
            {open ? <X size={18} aria-hidden="true" /> : <Menu size={18} aria-hidden="true" />}
          </button>
        </div>
      </nav>

      {/* Mobile sheet */}
      <div
        id="mobile-nav"
        className={cn(
          'lg:hidden overflow-hidden transition-[max-height,opacity] duration-300',
          open ? 'max-h-[28rem] opacity-100 border-t border-white/8' : 'max-h-0 opacity-0',
        )}
      >
        <ul className="flex flex-col gap-1 bg-ink/95 px-6 py-6 backdrop-blur-xl">
          {NAV.map((item) => (
            <li key={item.href}>
              <Link
                href={item.href}
                className="block rounded-lg px-3 py-3 text-sm font-medium text-cream/80 hover:bg-white/8 hover:text-cream"
              >
                {item.label}
              </Link>
            </li>
          ))}
          <li className="mt-2 border-t border-white/8 pt-3">
            <Link
              href={user ? '/account' : '/login'}
              className="block rounded-lg px-3 py-3 text-sm font-medium text-saffron"
            >
              {user ? `Hi, ${user.name.split(' ')[0]}` : 'Sign in'}
            </Link>
          </li>
        </ul>
      </div>
    </header>
  );
}
