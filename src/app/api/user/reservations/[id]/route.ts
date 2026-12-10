import { getCurrentUser } from '@/lib/auth/session';
import { jsonError, jsonOk } from '@/lib/http';
import { db } from '@/lib/prisma/db';

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentUser();
  if (!user) return jsonError(401, 'UNAUTHENTICATED');

  const { id } = await params;

  const reservation = await db.orm.public.Reservation
    .where({ id, userId: user.id })
    .first();

  if (!reservation) return jsonError(404, 'NOT_FOUND');

  // Oznaczamy jako anulowaną lub usuwamy
  await db.orm.public.Reservation.where({ id }).update({ status: 'cancelled' });

  return jsonOk({ ok: true });
}
