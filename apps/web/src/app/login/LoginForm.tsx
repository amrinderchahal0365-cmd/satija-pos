'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { z } from 'zod';
import { Button } from '@/components/ui/Button';
import { FieldError, Input, Label } from '@/components/ui/Input';
import { useAuth } from '@/lib/auth-store';
import { ApiClientError } from '@/lib/api-client';

const schema = z.object({
  email: z.string().email('Enter a valid email'),
  password: z.string().min(1, 'Password required'),
});

type Errors = Partial<Record<keyof z.infer<typeof schema>, string>>;

export function LoginForm({ next }: { next?: string }): JSX.Element {
  const router = useRouter();
  const login = useAuth((s) => s.login);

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
      await login(parsed.data.email, parsed.data.password);
      router.push(next && next.startsWith('/') ? next : '/account');
    } catch (err) {
      const message = err instanceof ApiClientError ? err.body.message : 'Could not sign in';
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
        <Label htmlFor="email" required>Email</Label>
        <Input id="email" name="email" type="email" autoComplete="email" required />
        <FieldError>{errors.email}</FieldError>
      </div>

      <div className="mt-5">
        <Label htmlFor="password" required>Password</Label>
        <Input id="password" name="password" type="password" autoComplete="current-password" required />
        <FieldError>{errors.password}</FieldError>
      </div>

      <Button type="submit" size="lg" className="mt-7 w-full" disabled={submitting}>
        {submitting ? 'Signing in…' : 'Sign in'}
      </Button>
    </form>
  );
}
