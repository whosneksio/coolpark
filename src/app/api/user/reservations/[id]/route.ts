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

  const cancelled = await db.transaction(async (tx) => {
    const reservation = await tx.orm.public.Reservation
      .where({ id, userId: user.id })
      .first();

    if (!reservation) return null;

    if (reservation.status !== 'cancelled') {
      await tx.orm.public.Reservation.where({ id }).update({ status: 'cancelled' });

      const payment = await tx.orm.public.Payment.where({ reservationId: id }).first();
      if (payment && payment.status === 'paid') {
        await tx.orm.public.Payment.where({ id: payment.id }).update({
          status: payment.amountCents > 0 ? 'refunded' : 'cancelled',
        });
      }

      const otherConfirmed = await tx.orm.public.Reservation
        .where({ parkingSpotId: reservation.parkingSpotId, status: 'confirmed' })
        .first();

      if (!otherConfirmed) {
        const spot = await tx.orm.public.ParkingSpot
          .where({ id: reservation.parkingSpotId })
          .first();
        if (spot && !spot.isAvailable) {
          await tx.orm.public.ParkingSpot.where({ id: spot.id }).update({
            isAvailable: true,
          });
          const map = await tx.orm.public.ParkingMap
            .where({ id: spot.parkingMapId })
            .first();
          if (map) {
            await tx.orm.public.ParkingMap.where({ id: map.id }).update({
              freeSpots: Math.min(map.totalSpots, map.freeSpots + 1),
            });
          }
        }
      }
    }

    return reservation;
  });

  if (!cancelled) return jsonError(404, 'NOT_FOUND');

  return jsonOk({ ok: true });
}
