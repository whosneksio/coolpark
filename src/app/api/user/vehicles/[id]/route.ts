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

  const vehicle = await db.orm.public.Vehicle
    .where({ id, userId: user.id })
    .first();

  if (!vehicle) return jsonError(404, 'NOT_FOUND');

  await db.orm.public.Vehicle.where({ id }).delete();

  return jsonOk({ ok: true });
}
