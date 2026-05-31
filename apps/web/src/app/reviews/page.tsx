import type { Metadata } from 'next';
import { Star } from 'lucide-react';
import { Container } from '@/components/ui/Container';
import { Reveal } from '@/components/ui/Reveal';

export const metadata: Metadata = {
  title: 'Reviews',
  description: 'Real reviews from real diners — collected from Zomato, Google, and our own loyalty members.',
};

const REVIEWS = [
  {
    name: 'Aanya K.', city: 'New Delhi', rating: 5,
    title: 'Pizza was a moment',
    body: 'The Satija Special Pizza is the most cinematic plate of food I have eaten in Delhi. Crust like a dream, perfectly balanced toppings, and the saffron drizzle on top made it sing.',
    date: '2026-04-18',
    source: 'Loyalty',
  },
  {
    name: 'Rohan M.', city: 'Gurugram', rating: 5,
    title: 'My new birthday spot',
    body: 'Booked their Bento Cake 250G for my partner — they handed me a cake that looked like it belonged in a magazine. The team even left a handwritten note.',
    date: '2026-03-30',
    source: 'Zomato',
  },
  {
    name: 'Priya S.', city: 'Noida', rating: 5,
    title: 'Pasta with a story',
    body: 'Italian White Sauce Pasta is now in my top 3 in NCR. Smooth, balanced, not a drop of cream-overload. The sourdough garlic bread on the side is the actual hero.',
    date: '2026-03-12',
    source: 'Google',
  },
  {
    name: 'Karan V.', city: 'New Delhi', rating: 4,
    title: 'Loyalty earned',
    body: 'Joined the loyalty program after my second visit and have been back five times since. The Couple Combo 3 is genuinely the best ₹479 I have spent this year.',
    date: '2026-02-22',
    source: 'Loyalty',
  },
  {
    name: 'Meera P.', city: 'New Delhi', rating: 5,
    title: 'Service like cinema',
    body: 'It rarely happens that the service matches the food, but every time we have come, the staff have nailed it. Reservations smooth, water topped up, no rush, no awkward pauses.',
    date: '2026-02-04',
    source: 'Google',
  },
  {
    name: 'Ishaan G.', city: 'Faridabad', rating: 5,
    title: 'The Satija Special Burger',
    body: 'I would drive across town for that burger meal. The fries are the right kind of crispy, the patty is the right kind of juicy, and the lemonade tastes like summer.',
    date: '2026-01-28',
    source: 'Zomato',
  },
];

const RATING_AVG = (REVIEWS.reduce((s, r) => s + r.rating, 0) / REVIEWS.length).toFixed(1);

export default function ReviewsPage(): JSX.Element {
  return (
    <article className="pt-32 md:pt-44">
      <Container>
        <Reveal>
          <p className="font-mono text-[10px] uppercase tracking-[0.4em] text-saffron">Reviews</p>
          <h1 className="mt-4 font-display font-semibold leading-tight tracking-tight text-cream text-display max-w-3xl">
            Real diners. Real plates. Real words.
          </h1>
          <div className="mt-6 flex items-center gap-3 text-cream/70">
            <div className="flex" aria-label={`Average rating ${RATING_AVG} out of 5`}>
              {Array.from({ length: 5 }).map((_, i) => (
                <Star key={i} size={18} className="fill-saffron text-saffron" aria-hidden="true" />
              ))}
            </div>
            <p className="font-mono text-sm tabular-nums">
              {RATING_AVG} · {REVIEWS.length} verified reviews
            </p>
          </div>
        </Reveal>

        <div className="mt-14 grid gap-6 md:grid-cols-2">
          {REVIEWS.map((r) => (
            <Reveal key={r.name + r.date}>
              <article className="flex h-full flex-col rounded-3xl border border-white/8 bg-ink-soft p-7">
                <div className="flex items-baseline justify-between">
                  <p className="font-display text-lg text-cream">{r.title}</p>
                  <span className="font-mono text-[10px] uppercase tracking-[0.3em] text-saffron">{r.source}</span>
                </div>
                <div className="mt-2 flex" aria-label={`Rated ${r.rating} of 5`}>
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star
                      key={i}
                      size={14}
                      className={i < r.rating ? 'fill-saffron text-saffron' : 'text-cream/15'}
                      aria-hidden="true"
                    />
                  ))}
                </div>
                <p className="mt-5 flex-1 text-sm leading-relaxed text-cream/70">{r.body}</p>
                <p className="mt-6 font-mono text-xs text-cream/45">
                  {r.name} · {r.city} · {new Date(r.date).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })}
                </p>
              </article>
            </Reveal>
          ))}
        </div>
      </Container>

      <div className="h-24" />
    </article>
  );
}
