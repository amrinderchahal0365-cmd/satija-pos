'use client';

import { useState } from 'react';
import { z } from 'zod';
import { Button } from '@/components/ui/Button';
import { FieldError, Input, Label, Textarea } from '@/components/ui/Input';

const contactSchema = z.object({
  name: z.string().min(2, 'Name is required'),
  email: z.string().email('Enter a valid email'),
  subject: z.string().min(2, 'Subject is required').max(140),
  message: z.string().min(10, 'Tell us a little more').max(2000),
});

type FormErrors = Partial<Record<keyof z.infer<typeof contactSchema>, string>>;
type SubmitState = { kind: 'idle' } | { kind: 'submitting' } | { kind: 'success' } | { kind: 'error'; message: string };

export function ContactForm(): JSX.Element {
  const [errors, setErrors] = useState<FormErrors>({});
  const [state, setState] = useState<SubmitState>({ kind: 'idle' });

  async function onSubmit(event: React.FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setErrors({});

    const data = Object.fromEntries(new FormData(event.currentTarget));
    const parsed = contactSchema.safeParse(data);
    if (!parsed.success) {
      const fieldErrors: FormErrors = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as keyof FormErrors;
        if (!fieldErrors[key]) fieldErrors[key] = issue.message;
      }
      setErrors(fieldErrors);
      return;
    }

    setState({ kind: 'submitting' });
    // Phase 8 wires this to the NotificationModule. Until then, the
    // browser hands the message off to the user's own mail client so
    // every submission still reaches a human.
    const params = new URLSearchParams({
      subject: parsed.data.subject,
      body: `From: ${parsed.data.name} <${parsed.data.email}>\n\n${parsed.data.message}`,
    });
    window.location.href = `mailto:hello@satija.example?${params.toString()}`;
    setState({ kind: 'success' });
    (event.currentTarget as HTMLFormElement).reset();
  }

  return (
    <form
      onSubmit={onSubmit}
      noValidate
      className="rounded-3xl border border-white/8 bg-ink-soft p-7 md:p-9"
    >
      <div className="grid gap-5 md:grid-cols-2">
        <div>
          <Label htmlFor="name" required>Name</Label>
          <Input id="name" name="name" autoComplete="name" required />
          <FieldError>{errors.name}</FieldError>
        </div>
        <div>
          <Label htmlFor="email" required>Email</Label>
          <Input id="email" name="email" type="email" autoComplete="email" required />
          <FieldError>{errors.email}</FieldError>
        </div>
      </div>

      <div className="mt-5">
        <Label htmlFor="subject" required>Subject</Label>
        <Input id="subject" name="subject" required />
        <FieldError>{errors.subject}</FieldError>
      </div>

      <div className="mt-5">
        <Label htmlFor="message" required>Message</Label>
        <Textarea id="message" name="message" rows={6} required />
        <FieldError>{errors.message}</FieldError>
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
        <p className="text-xs text-cream/45">
          We never share your email. Replies usually arrive within an hour during service.
        </p>
        <Button type="submit" size="lg" disabled={state.kind === 'submitting'}>
          {state.kind === 'submitting' ? 'Sending…' : 'Send message'}
        </Button>
      </div>

      {state.kind === 'success' ? (
        <p role="status" className="mt-5 rounded-xl border border-olive/30 bg-olive/10 px-4 py-3 text-sm text-olive">
          Message ready in your mail client — send it and we&apos;ll get back to you.
        </p>
      ) : null}
      {state.kind === 'error' ? (
        <p role="alert" className="mt-5 rounded-xl border border-coral/30 bg-coral/10 px-4 py-3 text-sm text-coral">
          {state.message}
        </p>
      ) : null}
    </form>
  );
}
