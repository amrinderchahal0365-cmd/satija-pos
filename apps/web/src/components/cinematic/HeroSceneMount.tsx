'use client';

import dynamic from 'next/dynamic';

/**
 * Dynamic, SSR-disabled mount for the heavy Three.js scene. Importing
 * with `dynamic(..., { ssr: false })` requires being inside a Client
 * Component, which is what this wrapper is for.
 */
const HeroScene = dynamic(() => import('./HeroScene'), {
  ssr: false,
  loading: () => null,
});

const HERO_POSTER =
  'https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=1920&q=80';

export default function HeroSceneMount(): JSX.Element {
  return (
    <HeroScene
      className="fixed inset-0 -z-0 h-full w-full"
      posterUrl={HERO_POSTER}
    />
  );
}
