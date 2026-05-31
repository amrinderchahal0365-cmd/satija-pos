import { forwardRef, type InputHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { cn } from '@/lib/cn';

const FIELD_BASE =
  'w-full rounded-xl border border-ink-line bg-ink-soft px-4 py-3 text-cream placeholder:text-cream/40 ' +
  'focus:border-saffron focus:ring-2 focus:ring-saffron/30 focus:outline-none ' +
  'transition-colors duration-150 ' +
  'disabled:opacity-50';

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  function Input({ className, type = 'text', ...rest }, ref) {
    return <input ref={ref} type={type} className={cn(FIELD_BASE, className)} {...rest} />;
  },
);

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(
  function Textarea({ className, rows = 4, ...rest }, ref) {
    return <textarea ref={ref} rows={rows} className={cn(FIELD_BASE, 'resize-none', className)} {...rest} />;
  },
);

export function Label({
  children,
  htmlFor,
  required,
  className,
}: {
  children: React.ReactNode;
  htmlFor: string;
  required?: boolean;
  className?: string;
}): JSX.Element {
  return (
    <label
      htmlFor={htmlFor}
      className={cn(
        'mb-2 block text-xs font-medium uppercase tracking-[0.2em] text-cream/60',
        className,
      )}
    >
      {children}
      {required ? <span aria-hidden="true" className="ml-1 text-coral">*</span> : null}
    </label>
  );
}

export function FieldError({ children }: { children?: React.ReactNode }): JSX.Element | null {
  if (!children) return null;
  return (
    <p role="alert" className="mt-2 text-xs text-coral">
      {children}
    </p>
  );
}
