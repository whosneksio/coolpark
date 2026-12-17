import { getCurrentUser } from '@/lib/auth/session';
import { jsonError, jsonOk } from '@/lib/http';
import { db } from '@/lib/prisma/db';

export const SUBSCRIPTION_PLAN = {
  id: 'standard',
  name: 'Abonament CoolPark',
  pricePln: 99,
  amountCents: 9900,
  durationDays: 30,
  description: 'Jeden prosty abonament na wygodne parkowanie na wszystkich parkingach.',
  features: [
    'Dostęp do wszystkich parkingów CoolPark',
    'Nielimitowana liczba pojazdów i rezerwacji dziennie',
    'Rezerwacja bez dodatkowych opłat',
  ],
};

// Pobranie aktualnej subskrypcji użytkownika
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return jsonError(401, 'UNAUTHENTICATED');

  const subscription = await db.orm.public.Subscription
    .where({ userId: user.id, status: 'active' })
    .first();

  return jsonOk({
    subscription,
    plan: SUBSCRIPTION_PLAN,
  });
}

// Aktywacja subskrypcji
export async function POST() {
  const user = await getCurrentUser();
  if (!user) return jsonError(401, 'UNAUTHENTICATED');

  const now = new Date();
  const endsAt = new Date(now.getTime() + SUBSCRIPTION_PLAN.durationDays * 24 * 60 * 60 * 1000);

  // Anulujemy ewentualną dotychczasową aktywną subskrypcję
  const existing = await db.orm.public.Subscription
    .where({ userId: user.id, status: 'active' })
    .all();

  for (const sub of existing) {
    await db.orm.public.Subscription.where({ id: sub.id }).update({ status: 'replaced' });
  }

  // Tworzymy nową subskrypcję i zapisujemy transakcję
  const newSub = await db.transaction(async (tx) => {
    const created = await tx.orm.public.Subscription.create({
      userId: user.id,
      startsAt: now.toISOString(),
      endsAt: endsAt.toISOString(),
      amountCents: SUBSCRIPTION_PLAN.amountCents,
      status: 'active',
    });

    await tx.orm.public.Transaction.create({
      userId: user.id,
      amountCents: SUBSCRIPTION_PLAN.amountCents,
      type: 'subscription_payment',
      description: `${SUBSCRIPTION_PLAN.name} (${SUBSCRIPTION_PLAN.durationDays} dni)`,
    });

    return created;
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
