import { forwardRef, type InputHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { cn } from '@/lib/cn';

const BASE =
  'w-full rounded-xl border border-line bg-elev px-4 py-3 text-ink placeholder:text-ink-dim ' +
  'focus:border-brand focus:ring-2 focus:ring-brand/30 focus:outline-none ' +
  'transition-colors duration-150 disabled:opacity-50';

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  function Input({ className, type = 'text', ...rest }, ref) {
    return <input ref={ref} type={type} className={cn(BASE, className)} {...rest} />;
  },
);

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(
  function Textarea({ className, rows = 4, ...rest }, ref) {
    return <textarea ref={ref} rows={rows} className={cn(BASE, 'resize-none', className)} {...rest} />;
  },
);

export function Label({
  children, htmlFor, className,
}: { children: React.ReactNode; htmlFor: string; className?: string }): JSX.Element {
  return (
    <label
      htmlFor={htmlFor}
      className={cn('mb-2 block text-xs font-medium uppercase tracking-[0.2em] text-ink-muted', className)}
    >
      {children}
    </label>
  );
}
