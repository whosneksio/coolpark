import { getCurrentUser } from '@/lib/auth/session';
import { jsonError, jsonOk } from '@/lib/http';
import { db } from '@/lib/prisma/db';

// Pobranie historii transakcji i płatności zalogowanego użytkownika
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return jsonError(401, 'UNAUTHENTICATED');

  const transactions = await db.orm.public.Transaction
    .where({ userId: user.id })
    .include('payment', (payment) =>
      payment
        .select('id', 'amountCents', 'status', 'receipt', 'reservationId', 'createdAt')
        .include('reservation', (res) =>
          res
            .select('id', 'startsAt', 'endsAt', 'status')
            .include('parkingSpot', (spot) =>
              spot
                .select('id', 'label')
                .include('parkingMap', (map) => map.select('id', 'name', 'location')),
            )
            .include('vehicle', (veh) => veh.select('id', 'name', 'licensePlate')),
        ),
    )
    .all();

  const sorted = [...transactions].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );

  return jsonOk({ transactions: sorted });
}
