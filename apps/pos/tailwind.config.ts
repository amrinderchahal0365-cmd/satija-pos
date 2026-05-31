import type { Config } from 'tailwindcss';

/**
 * POS design tokens. High-contrast, brutalist clarity, large touch targets.
 * Operators do not get the cinematic treatment — they get speed and legibility.
 */
const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        canvas: '#0e0f12',
        surface: '#161821',
        elev: '#1d2030',
        line: '#2c3142',
        ink: { DEFAULT: '#fafaf9', muted: '#a3a8b8', dim: '#62687a' },
        brand: { DEFAULT: '#f59e0b', deep: '#b45309', soft: '#fde68a' },
        ok: '#22c55e',
        warn: '#f59e0b',
        bad: '#ef4444',
        info: '#3b82f6',
      },
      fontFamily: {
        body: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'monospace'],
      },
      fontSize: {
        keypad: ['1.75rem', { lineHeight: '1', letterSpacing: '-0.01em' }],
      },
      boxShadow: {
        card: '0 8px 24px -16px rgba(0,0,0,0.6)',
        focus: '0 0 0 3px rgba(245,158,11,0.4)',
      },
    },
  },
  plugins: [],
};

export default config;
