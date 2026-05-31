import { forwardRef, type ButtonHTMLAttributes } from 'react';
import { cn } from '@/lib/cn';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';
type Size = 'sm' | 'md' | 'lg';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
}

const VARIANT: Record<Variant, string> = {
  primary:
    'bg-saffron text-ink hover:bg-saffron-glow shadow-glow ' +
    'focus-visible:ring-saffron-glow',
  secondary:
    'bg-white/8 text-cream backdrop-blur border border-white/12 hover:bg-white/14 ' +
    'focus-visible:ring-cream',
  ghost:
    'bg-transparent text-cream hover:bg-white/8 ' +
    'focus-visible:ring-cream',
  danger:
    'bg-coral text-white hover:bg-coral-deep ' +
    'focus-visible:ring-coral',
};

const SIZE: Record<Size, string> = {
  sm: 'h-9 px-4 text-sm',
  md: 'h-11 px-6 text-sm',
  lg: 'h-14 px-9 text-base',
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { className, variant = 'primary', size = 'md', type = 'button', ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-full font-medium tracking-tight',
        'transition-[background,box-shadow,transform] duration-200',
        'active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-ink',
        'disabled:opacity-50 disabled:pointer-events-none',
        VARIANT[variant],
        SIZE[size],
        className,
      )}
      {...rest}
    />
  );
});
