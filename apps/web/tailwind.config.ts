import type { Config } from 'tailwindcss';

/**
 * Satija brand system — premium food luxury.
 * Dark warm ink + saffron/coral accents + cream highlights.
 */
const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        ink: {
          DEFAULT: '#0a0908',
          soft: '#141210',
          mute: '#1f1c19',
          line: '#2a2622',
        },
        cream: {
          DEFAULT: '#fef3c7',
          soft: '#fef9e6',
        },
        saffron: {
          DEFAULT: '#f59e0b',
          deep: '#b45309',
          glow: '#fbbf24',
        },
        coral: {
          DEFAULT: '#f43f5e',
          deep: '#9f1239',
        },
        olive: {
          DEFAULT: '#84cc16',
          deep: '#3f6212',
        },
      },
      fontFamily: {
        display: ['var(--font-display)', 'system-ui', 'sans-serif'],
        body: ['var(--font-body)', 'system-ui', 'sans-serif'],
        mono: ['var(--font-mono)', 'ui-monospace', 'monospace'],
      },
      fontSize: {
        hero: ['clamp(3rem, 9vw, 8rem)', { lineHeight: '0.95', letterSpacing: '-0.03em' }],
        display: ['clamp(2rem, 5vw, 4rem)', { lineHeight: '1.05', letterSpacing: '-0.02em' }],
      },
      backgroundImage: {
        'saffron-glow': 'radial-gradient(ellipse at center, rgba(245,158,11,0.20) 0%, transparent 70%)',
        'noise': 'url("data:image/svg+xml;utf8,<svg xmlns=\'http://www.w3.org/2000/svg\' width=\'160\' height=\'160\'><filter id=\'n\'><feTurbulence type=\'fractalNoise\' baseFrequency=\'0.9\' numOctaves=\'2\' stitchTiles=\'stitch\'/></filter><rect width=\'100%\' height=\'100%\' filter=\'url(%23n)\' opacity=\'0.85\'/></svg>")',
      },
      boxShadow: {
        glow: '0 10px 50px -12px rgba(245,158,11,0.45)',
        card: '0 24px 60px -30px rgba(0,0,0,0.65)',
      },
      animation: {
        shimmer: 'shimmer 2.4s linear infinite',
        floaty: 'floaty 6s ease-in-out infinite',
      },
      keyframes: {
        shimmer: {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
        floaty: {
          '0%, 100%': { transform: 'translate3d(0, 0, 0)' },
          '50%': { transform: 'translate3d(0, -8px, 0)' },
        },
      },
    },
  },
  plugins: [],
};

export default config;
