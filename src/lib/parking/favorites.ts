import { db } from '@/lib/prisma/db';

export async function getUserFavorites(userId: string): Promise<string[]> {
  const pref = await db.orm.public.PaymentInfo
    .where({ userId, preferredMethod: 'favorite_parking_maps' })
    .first();

  if (!pref || !pref.details) return [];
  try {
    const data = typeof pref.details === 'string' ? JSON.parse(pref.details) : pref.details;
    return Array.isArray(data.mapIds) ? data.mapIds : [];
  } catch {
    return [];
  }
}

export async function setUserFavorites(userId: string, mapIds: string[]) {
  const existing = await db.orm.public.PaymentInfo
    .where({ userId, preferredMethod: 'favorite_parking_maps' })
    .first();

  const details = { mapIds };

  if (existing) {
    await db.orm.public.PaymentInfo.where({ id: existing.id }).update({ details });
  } else {
    await db.orm.public.PaymentInfo.create({
      userId,
      preferredMethod: 'favorite_parking_maps',
      details,
    });
  }
}
