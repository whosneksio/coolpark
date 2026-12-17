import { z } from 'zod';
import { getCurrentUser } from '@/lib/auth/session';
import { BAD_JSON, jsonError, jsonOk, readJson } from '@/lib/http';
import {
  countReservationDays,
  DAILY_PARKING_PRICE_CENTS,
  dayRangeToIsoBounds,
  isValidIsoDate,
  PAYMENT_METHODS,
} from '@/lib/parking/pricing';
import { hasActiveUserSubscription } from '@/lib/parking/subscription';
import { db } from '@/lib/prisma/db';

const reservationSchema = z.object({
  parkingSpotId: z.string().uuid(),
  vehicleId: z.string().uuid(),
  startDate: z.string().refine(isValidIsoDate, 'Nieprawidłowa data rozpoczęcia.'),
  endDate: z.string().refine(isValidIsoDate, 'Nieprawidłowa data zakończenia.'),
  paymentMethod: z.enum(PAYMENT_METHODS).default('blik'),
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
    .include('payment', (payment) =>
      payment.select('id', 'amountCents', 'status', 'receipt'),
    )
    .all();

  return jsonOk({ reservations });
}

// Tworzenie nowej rezerwacji z płatnością (tylko pełne dni)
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

  const { parkingSpotId, vehicleId, startDate, endDate, paymentMethod } = parsed.data;
  const days = countReservationDays(startDate, endDate);
  if (days <= 0) {
    return jsonError(400, 'INVALID_DATE_RANGE', 'Dzień zakończenia nie może być wcześniejszy niż dzień rozpoczęcia.');
  }

  const { startsAt, endsAt } = dayRangeToIsoBounds(startDate, endDate);

  // Weryfikacja pojazdu użytkownika
  const vehicle = await db.orm.public.Vehicle
    .where({ id: vehicleId, userId: user.id })
    .first();
  if (!vehicle) {
    return jsonError(404, 'VEHICLE_NOT_FOUND', 'Wybrany pojazd nie istnieje.');
  }

  // Sprawdzenie aktywnej subskrypcji (abonament zwalnia z opłaty i limitów)
  const hasActiveSubscription = await hasActiveUserSubscription(user.id);

  const amountCents = hasActiveSubscription ? 0 : days * DAILY_PARKING_PRICE_CENTS;
  const effectiveMethod = hasActiveSubscription ? 'subscription' : paymentMethod;

  // Weryfikacja miejsca, limitów, płatności i utworzenie rezerwacji w transakcji
  const result = await db.transaction(async (tx) => {
    const newStart = new Date(startsAt).getTime();
    const newEnd = new Date(endsAt).getTime();

    if (!hasActiveSubscription) {
      const userReservations = await tx.orm.public.Reservation
        .where({ userId: user.id, status: 'confirmed' })
        .all();

      const hasDailyConflict = userReservations.some((r) => {
        const rStart = new Date(r.startsAt).getTime();
        const rEnd = new Date(r.endsAt).getTime();
        return newStart <= rEnd && newEnd >= rStart;
      });

      if (hasDailyConflict) {
        return { error: 'DAILY_RESERVATION_LIMIT' as const };
      }
    }

    const spot = await tx.orm.public.ParkingSpot.where({ id: parkingSpotId }).first();
    if (!spot || !spot.isAvailable) {
      return { error: 'SPOT_UNAVAILABLE' as const };
    }

    const existingReservations = await tx.orm.public.Reservation
      .where({ parkingSpotId, status: 'confirmed' })
      .all();

    const hasConflict = existingReservations.some((r) => {
      const rStart = new Date(r.startsAt).getTime();
      const rEnd = new Date(r.endsAt).getTime();
      return newStart <= rEnd && newEnd >= rStart;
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

    const payment = await tx.orm.public.Payment.create({
      userId: user.id,
      reservationId: reservation.id,
      amountCents,
      status: 'paid',
      receipt: {
        method: effectiveMethod,
        days,
        pricePerDayCents: DAILY_PARKING_PRICE_CENTS,
        coveredBySubscription: hasActiveSubscription,
        paidAt: new Date().toISOString(),
      },
    });

    await tx.orm.public.Transaction.create({
      userId: user.id,
      paymentId: payment.id,
      amountCents,
      type: 'reservation_payment',
      description: `Rezerwacja miejsca ${spot.label} (${days} ${days === 1 ? 'dzień' : 'dni'})`,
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

    return { reservation, payment };
  });

  if ('error' in result) {
    if (result.error === 'DAILY_RESERVATION_LIMIT') {
      return jsonError(
        409,
        'DAILY_RESERVATION_LIMIT',
        'Bez aktywnej subskrypcji możesz mieć tylko 1 rezerwację na dany dzień.',
      );
    }
    if (result.error === 'SPOT_UNAVAILABLE') {
      return jsonError(409, 'SPOT_UNAVAILABLE', 'Miejsce jest zablokowane lub niedostępne.');
    }
    return jsonError(409, 'SPOT_ALREADY_RESERVED', 'Miejsce jest już zajęte w wybranym terminie.');
  }

  return jsonOk(
    { reservation: result.reservation, payment: result.payment },
    201,
  );
}
