import type { HTMLAttributes } from 'react';
import { cn } from '@/lib/cn';

export function Container({ className, ...rest }: HTMLAttributes<HTMLDivElement>): JSX.Element {
  return <div className={cn('mx-auto w-full max-w-7xl px-6 md:px-10', className)} {...rest} />;
}
