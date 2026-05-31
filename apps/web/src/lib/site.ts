/**
 * Brand-level site config consumed by every layout, header, footer, and
 * SEO metadata generator. Values here come from env or are baked at
 * build time. Single source of truth — never inline brand strings.
 */

export const SITE = {
  name: 'Satija',
  tagline: 'Where every plate is a moment.',
  description:
    'A premium kitchen in the heart of New Delhi — wood-fired pizzas, hand-tossed pastas, slow-baked cakes, and signature cinematic combos.',
  url: process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000',
  email: 'hello@satija.example',
  phone: '+91 11 0000 0000',
  address: 'Plot 12, Main Market, New Delhi 110001',
  hours: [
    { day: 'Monday – Thursday', open: '11:00', close: '23:00' },
    { day: 'Friday – Saturday', open: '11:00', close: '00:30' },
    { day: 'Sunday',            open: '10:00', close: '23:00' },
  ],
  social: {
    instagram: 'https://instagram.com/satija',
    twitter: 'https://twitter.com/satija',
  },
  defaultBranchSlug: process.env.NEXT_PUBLIC_DEFAULT_BRANCH_SLUG ?? 'satija-flagship',
} as const;

/** Top-level navigation rendered in the header and footer. */
export const NAV: ReadonlyArray<{ label: string; href: string }> = [
  { label: 'Menu',         href: '/menu' },
  { label: 'About',        href: '/about' },
  { label: 'Reservations', href: '/reservation' },
  { label: 'Offers',       href: '/offers' },
  { label: 'Loyalty',      href: '/loyalty' },
  { label: 'Reviews',      href: '/reviews' },
  { label: 'Contact',      href: '/contact' },
] as const;
