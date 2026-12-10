import { z } from 'zod';
import { getCurrentUser } from '@/lib/auth/session';
import { BAD_JSON, jsonError, jsonOk, readJson } from '@/lib/http';
import { db } from '@/lib/prisma/db';

export const SUBSCRIPTION_PLANS = [
  {
    id: 'basic',
    name: 'Plan Standard',
    pricePln: 99,
    amountCents: 9900,
    durationDays: 30,
    description: 'Nielimitowany dostęp do wybranych 2 parkingów miejskich.',
    features: ['Wstęp na 2 ulubione parkingi', 'Gwarantowane wolne miejsce', 'Wsparcie 24/7'],
  },
  {
    id: 'pro',
    name: 'Plan Premium',
    pricePln: 199,
    amountCents: 19900,
    durationDays: 30,
    popular: true,
    description: 'Pełna elastyczność i wstęp na wszystkie parkingi CoolPark w Polsce.',
    features: [
      'Wstęp na WSZYSTKIE parkingi w sieci',
      'Pierwszeństwo rezerwacji w godzinach szczytu',
      'Możliwość zaparkowania do 2 aut jednocześnie',
      'Dedykowana infolinia VIP',
    ],
  },
  {
    id: 'annual',
    name: 'Plan Roczny VIP',
    pricePln: 1990,
    amountCents: 199000,
    durationDays: 365,
    description: 'Pakiet roczny z 2 miesiącami parkowania gratis.',
    features: [
      'Wszystkie zalety pakietu Premium',
      '2 miesiące gratis w cenie',
      'Bezpłatne ładowanie aut elektrycznych (EV)',
      'Priorytetowe stanowiska VIP',
    ],
  },
];

const subscribeSchema = z.object({
  planId: z.enum(['basic', 'pro', 'annual']),
});

// Pobranie aktualnej subskrypcji użytkownika
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return jsonError(401, 'UNAUTHENTICATED');

  const subscription = await db.orm.public.Subscription
    .where({ userId: user.id, status: 'active' })
    .first();

  return jsonOk({
    subscription,
    plans: SUBSCRIPTION_PLANS,
  });
}

// Aktywacja nowej subskrypcji
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return jsonError(401, 'UNAUTHENTICATED');

  const body = await readJson(request);
  if (body === BAD_JSON) return jsonError(400, 'INVALID_JSON');

  const parsed = subscribeSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(400, 'INVALID_BODY');
  }

  const plan = SUBSCRIPTION_PLANS.find((p) => p.id === parsed.data.planId);
  if (!plan) return jsonError(404, 'PLAN_NOT_FOUND');

  const now = new Date();
  const endsAt = new Date(now.getTime() + plan.durationDays * 24 * 60 * 60 * 1000);

  // Anulujemy ewentualną dotychczasową aktywną subskrypcję
  const existing = await db.orm.public.Subscription
    .where({ userId: user.id, status: 'active' })
    .all();

  for (const sub of existing) {
    await db.orm.public.Subscription.where({ id: sub.id }).update({ status: 'replaced' });
  }

  // Tworzymy nową subskrypcję
  const newSub = await db.orm.public.Subscription.create({
    userId: user.id,
    startsAt: now.toISOString(),
    endsAt: endsAt.toISOString(),
    amountCents: plan.amountCents,
    status: 'active',
  });

  return jsonOk({ subscription: newSub }, 201);
}

// Anulowanie aktywnej subskrypcji
export async function DELETE() {
  const user = await getCurrentUser();
  if (!user) return jsonError(401, 'UNAUTHENTICATED');

  const active = await db.orm.public.Subscription
    .where({ userId: user.id, status: 'active' })
    .all();

  for (const sub of active) {
    await db.orm.public.Subscription.where({ id: sub.id }).update({ status: 'cancelled' });
  }

  return jsonOk({ ok: true });
}
