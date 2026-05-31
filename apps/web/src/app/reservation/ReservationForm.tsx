'use client';

import { useMemo, useState } from 'react';
import { z } from 'zod';
import { Calendar, Clock, Users } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { FieldError, Input, Label, Textarea } from '@/components/ui/Input';
import { formatDate } from '@/lib/format';

const TIME_SLOTS = [
  '11:30', '12:00', '12:30', '13:00', '13:30', '14:00', '14:30',
  '18:30', '19:00', '19:30', '20:00', '20:30', '21:00', '21:30', '22:00',
];

const reservationSchema = z.object({
  name: z.string().min(2, 'Name is required'),
  phone: z.string().regex(/^\+?[0-9\s-]{7,20}$/, 'Enter a valid phone'),
  email: z.string().email().optional().or(z.literal('').transform(() => undefined)),
  date: z.string().min(1, 'Pick a date'),
  time: z.string().min(1, 'Pick a time'),
  partySize: z.coerce.number().int().min(1).max(8),
  specialRequests: z.string().max(500).optional(),
});

type Errors = Partial<Record<keyof z.infer<typeof reservationSchema>, string>>;
type State =
  | { kind: 'idle' }
  | { kind: 'submitting' }
  | { kind: 'success'; reservationFor: string }
  | { kind: 'error'; message: string };

export function ReservationForm(): JSX.Element {
  const [errors, setErrors] = useState<Errors>({});
  const [state, setState] = useState<State>({ kind: 'idle' });

  const minDate = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const maxDate = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() + 30);
    return d.toISOString().slice(0, 10);
  }, []);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setErrors({});

    const data = Object.fromEntries(new FormData(event.currentTarget));
    const parsed = reservationSchema.safeParse(data);
    if (!parsed.success) {
      const fieldErrors: Errors = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as keyof Errors;
        if (!fieldErrors[key]) fieldErrors[key] = issue.message;
      }
      setErrors(fieldErrors);
      return;
    }

    setState({ kind: 'submitting' });

    // The reservation API endpoint ships in Phase 8. Until then, this
    // form composes a confirmation email and hands it to the customer's
    // mail client so the booking still reaches our hosts.
    const reservedFor = `${formatDate(parsed.data.date)} at ${parsed.data.time}`;
    const subject = `Table for ${parsed.data.partySize} — ${parsed.data.name}`;
    const body = [
      `Reservation request`,
      ``,
      `Name: ${parsed.data.name}`,
      `Phone: ${parsed.data.phone}`,
      parsed.data.email ? `Email: ${parsed.data.email}` : '',
      `When: ${reservedFor}`,
      `Party: ${parsed.data.partySize}`,
      parsed.data.specialRequests ? `Notes: ${parsed.data.specialRequests}` : '',
    ].filter(Boolean).join('\n');

    const url = `mailto:hello@satija.example?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    window.location.href = url;
    setState({ kind: 'success', reservationFor: reservedFor });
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
          <Label htmlFor="phone" required>Phone</Label>
          <Input id="phone" name="phone" type="tel" autoComplete="tel" required placeholder="+91" />
          <FieldError>{errors.phone}</FieldError>
        </div>
      </div>

      <div className="mt-5">
        <Label htmlFor="email">Email</Label>
        <Input id="email" name="email" type="email" autoComplete="email" />
        <FieldError>{errors.email}</FieldError>
      </div>

      <div className="mt-5 grid gap-5 md:grid-cols-3">
        <div>
          <Label htmlFor="date" required>
            <span className="inline-flex items-center gap-1.5"><Calendar size={11} aria-hidden="true" /> Date</span>
          </Label>
          <Input id="date" name="date" type="date" min={minDate} max={maxDate} required />
          <FieldError>{errors.date}</FieldError>
        </div>
        <div>
          <Label htmlFor="time" required>
            <span className="inline-flex items-center gap-1.5"><Clock size={11} aria-hidden="true" /> Time</span>
          </Label>
          <select
            id="time"
            name="time"
            required
            defaultValue=""
            className="w-full rounded-xl border border-ink-line bg-ink-soft px-4 py-3 text-cream focus:border-saffron focus:ring-2 focus:ring-saffron/30 focus:outline-none"
          >
            <option value="" disabled>Pick a slot</option>
            {TIME_SLOTS.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
          <FieldError>{errors.time}</FieldError>
        </div>
        <div>
          <Label htmlFor="partySize" required>
            <span className="inline-flex items-center gap-1.5"><Users size={11} aria-hidden="true" /> Guests</span>
          </Label>
          <Input id="partySize" name="partySize" type="number" min={1} max={8} defaultValue={2} required />
          <FieldError>{errors.partySize}</FieldError>
        </div>
      </div>

      <div className="mt-5">
        <Label htmlFor="specialRequests">Special requests</Label>
        <Textarea id="specialRequests" name="specialRequests" rows={3} placeholder="Birthday cake, allergies, accessibility…" />
        <FieldError>{errors.specialRequests}</FieldError>
      </div>

      <Button type="submit" size="lg" className="mt-7 w-full" disabled={state.kind === 'submitting'}>
        {state.kind === 'submitting' ? 'Holding your table…' : 'Request reservation'}
      </Button>

      {state.kind === 'success' ? (
        <p role="status" className="mt-5 rounded-xl border border-olive/30 bg-olive/10 px-4 py-3 text-sm text-olive">
          Booking ready — confirm in your mail client. Hosts will reply within an hour to lock your table for {state.reservationFor}.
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
