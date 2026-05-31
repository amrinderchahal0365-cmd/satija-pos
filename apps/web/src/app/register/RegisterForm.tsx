'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { z } from 'zod';
import { Button } from '@/components/ui/Button';
import { FieldError, Input, Label } from '@/components/ui/Input';
import { useAuth } from '@/lib/auth-store';
import { ApiClientError } from '@/lib/api-client';

const schema = z.object({
  name: z.string().min(2, 'Name is required'),
  email: z.string().email('Enter a valid email'),
  phone: z.string().regex(/^\+?[0-9\s-]{7,20}$/, 'Enter a valid phone').optional().or(z.literal('').transform(() => undefined)),
  password: z
    .string()
    .min(8, 'At least 8 characters')
    .regex(/[a-z]/, 'Must contain a lowercase letter')
    .regex(/[A-Z]/, 'Must contain an uppercase letter')
    .regex(/[0-9]/, 'Must contain a number'),
});

type Errors = Partial<Record<keyof z.infer<typeof schema>, string>>;

export function RegisterForm({ next }: { next?: string }): JSX.Element {
  const router = useRouter();
  const register = useAuth((s) => s.register);

  const [errors, setErrors] = useState<Errors>({});
  const [submitting, setSubmitting] = useState(false);
  const [topError, setTopError] = useState<string | null>(null);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setErrors({});
    setTopError(null);

    const data = Object.fromEntries(new FormData(event.currentTarget));
    const parsed = schema.safeParse(data);
    if (!parsed.success) {
      const fieldErrors: Errors = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as keyof Errors;
        if (!fieldErrors[key]) fieldErrors[key] = issue.message;
      }
      setErrors(fieldErrors);
      return;
    }

    setSubmitting(true);
    try {
      await register(parsed.data);
      router.push(next && next.startsWith('/') ? next : '/account');
    } catch (err) {
      const message =
        err instanceof ApiClientError
          ? err.body.message
          : 'Could not create account';
      setTopError(message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form
      onSubmit={onSubmit}
      noValidate
      className="mt-8 rounded-3xl border border-white/8 bg-ink-soft p-7"
    >
      {topError ? (
        <p role="alert" className="mb-5 rounded-xl border border-coral/30 bg-coral/10 px-4 py-3 text-sm text-coral">
          {topError}
        </p>
      ) : null}

      <div>
        <Label htmlFor="name" required>Name</Label>
        <Input id="name" name="name" autoComplete="name" required />
        <FieldError>{errors.name}</FieldError>
      </div>

      <div className="mt-5">
        <Label htmlFor="email" required>Email</Label>
        <Input id="email" name="email" type="email" autoComplete="email" required />
        <FieldError>{errors.email}</FieldError>
      </div>

      <div className="mt-5">
        <Label htmlFor="phone">Phone</Label>
        <Input id="phone" name="phone" type="tel" autoComplete="tel" placeholder="+91" />
        <FieldError>{errors.phone}</FieldError>
      </div>

      <div className="mt-5">
        <Label htmlFor="password" required>Password</Label>
        <Input id="password" name="password" type="password" autoComplete="new-password" required />
        <FieldError>{errors.password}</FieldError>
        <p className="mt-2 text-xs text-cream/45">
          At least 8 characters, including upper, lower, and a number.
        </p>
      </div>

      <Button type="submit" size="lg" className="mt-7 w-full" disabled={submitting}>
        {submitting ? 'Creating account…' : 'Create account'}
      </Button>

      <p className="mt-5 text-xs leading-relaxed text-cream/45">
        By creating an account you agree to our reasonable use of your contact details for order updates and loyalty notifications. We never share data.
      </p>
    </form>
  );
}
