import { db } from '@/lib/prisma/db';

/** Checks whether the given user currently has an active, non-expired subscription. */
export async function hasActiveUserSubscription(userId: string): Promise<boolean> {
  const activeSub = await db.orm.public.Subscription
    .where({ userId, status: 'active' })
    .first();

  return Boolean(activeSub) && new Date(activeSub!.endsAt).getTime() > Date.now();
}
