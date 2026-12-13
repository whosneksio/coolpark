import { z } from 'zod';
import { getCurrentUser } from '@/lib/auth/session';
import { BAD_JSON, jsonError, jsonOk, readJson } from '@/lib/http';
import { db } from '@/lib/prisma/db';

const reservationSchema = z.object({
  parkingSpotId: z.string().uuid(),
  vehicleId: z.string().uuid(),
  startsAt: z.string().datetime(),
  endsAt: z.string().datetime(),
});

// Pobieranie rezerwacji zalogowanego użytkownika
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return jsonError(401, 'UNAUTHENTICATED');

  const reservations = await db.orm.public.Reservation
    .where({ userId: user.id })
    .include('parkingSpot', (spot) =>
      spot
        .select('id', 'label', 'parkingMapId')
        .include('parkingMap', (map) => map.select('id', 'name', 'location')),
    )
    .include('vehicle', (veh) => veh.select('id', 'name', 'licensePlate'))
    .all();

  return jsonOk({ reservations });
}

// Tworzenie nowej rezerwacji
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return jsonError(401, 'UNAUTHENTICATED');
  if (user.isAdmin) {
    return jsonError(403, 'FORBIDDEN', 'Administrator nie może tworzyć rezerwacji.');
  }

  const body = await readJson(request);
  if (body === BAD_JSON) return jsonError(400, 'INVALID_JSON');

  const parsed = reservationSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(400, 'INVALID_BODY', undefined, z.treeifyError(parsed.error));
  }

  const { parkingSpotId, vehicleId, startsAt, endsAt } = parsed.data;

  // Sprawdzamy czy termin ma sens
  if (new Date(endsAt).getTime() <= new Date(startsAt).getTime()) {
    return jsonError(400, 'INVALID_TIME_RANGE', 'Koniec rezerwacji musi być po jej rozpoczęciu.');
  }

  // Weryfikacja pojazdu użytkownika
  const vehicle = await db.orm.public.Vehicle
    .where({ id: vehicleId, userId: user.id })
    .first();
  if (!vehicle) {
    return jsonError(404, 'VEHICLE_NOT_FOUND', 'Wybrany pojazd nie istnieje.');
  }

  // Weryfikacja miejsca i utworzenie rezerwacji w transakcji
  const result = await db.transaction(async (tx) => {
    const spot = await tx.orm.public.ParkingSpot.where({ id: parkingSpotId }).first();
    if (!spot || !spot.isAvailable) {
      return { error: 'SPOT_UNAVAILABLE' as const };
    }

    // Sprawdzenie kolizji czasowych z innymi aktywnymi rezerwacjami tego miejsca
    const existingReservations = await tx.orm.public.Reservation
      .where({ parkingSpotId, status: 'confirmed' })
      .all();

    const newStart = new Date(startsAt).getTime();
    const newEnd = new Date(endsAt).getTime();

    const hasConflict = existingReservations.some((r) => {
      const rStart = new Date(r.startsAt).getTime();
      const rEnd = new Date(r.endsAt).getTime();
      return newStart < rEnd && newEnd > rStart;
    });

    if (hasConflict) {
      return { error: 'SPOT_ALREADY_RESERVED' as const };
    }

    const reservation = await tx.orm.public.Reservation.create({
      userId: user.id,
      parkingSpotId,
      vehicleId,
      startsAt,
      endsAt,
      status: 'confirmed',
    });

    await tx.orm.public.ParkingSpot.where({ id: parkingSpotId }).update({
      isAvailable: false,
    });

    const map = await tx.orm.public.ParkingMap.where({ id: spot.parkingMapId }).first();
    if (map) {
      await tx.orm.public.ParkingMap.where({ id: map.id }).update({
        freeSpots: Math.max(0, map.freeSpots - 1),
      });
    }

    return { reservation };
  });

  if ('error' in result) {
    if (result.error === 'SPOT_UNAVAILABLE') {
      return jsonError(409, 'SPOT_UNAVAILABLE', 'Miejsce jest zablokowane lub niedostępne.');
    }
    return jsonError(409, 'SPOT_ALREADY_RESERVED', 'Miejsce jest już zajęte w wybranym przedziale czasu.');
  }

  return jsonOk({ reservation: result.reservation }, 201);
}
