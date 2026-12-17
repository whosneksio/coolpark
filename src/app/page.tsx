import Link from 'next/link';
import {
  ParkingDirectory,
  type ParkingMapItem,
} from '@/components/parking/ParkingDirectory';
import type { VehicleOption } from '@/components/parking/ParkingReservationForm';
import { getCurrentUser } from '@/lib/auth/session';
import { getUserFavorites } from '@/lib/parking/favorites';
import { hasActiveUserSubscription } from '@/lib/parking/subscription';
import { db } from '@/lib/prisma/db';

export const dynamic = 'force-dynamic';

async function loadUserBookingContext(userId: string): Promise<{
  vehicles: VehicleOption[];
  hasActiveSubscription: boolean;
  favoriteIds: string[];
}> {
  try {
    const [vehicles, hasActiveSubscription, favoriteIds] = await Promise.all([
      db.orm.public.Vehicle.where({ userId }).all(),
      hasActiveUserSubscription(userId),
      getUserFavorites(userId),
    ]);
    return {
      vehicles: vehicles.map((v) => ({
        id: v.id,
        name: v.name,
        licensePlate: v.licensePlate,
      })),
      hasActiveSubscription,
      favoriteIds,
    };
  } catch {
    return { vehicles: [], hasActiveSubscription: false, favoriteIds: [] };
  }
}

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ parking?: string }>;
}) {
  const [{ parking: initialSelectedMapId }, user] = await Promise.all([
    searchParams,
    getCurrentUser().catch(() => null),
  ]);
  const isAdmin = Boolean(user?.isAdmin);

  let initialMaps: ParkingMapItem[] = [];
  try {
    initialMaps = await db.orm.public.ParkingMap
      .include('spots', (spots) => spots.select('id', 'label', 'isAvailable'))
      .all();
  } catch {
    initialMaps = [];
  }

  const bookingContext = user
    ? await loadUserBookingContext(user.id)
    : { vehicles: [], hasActiveSubscription: false, favoriteIds: [] };

  const subscriptionCard = !isAdmin ? (
    <div className="rounded-2xl border border-blue-500/30 bg-gradient-to-br from-blue-600 to-blue-700 p-6 text-white shadow-lg">
      <div className="inline-flex items-center rounded-full bg-white/15 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-blue-50">
        ★ Abonament CoolPark
      </div>

      <h3 className="mt-4 text-xl font-extrabold leading-snug">
        {bookingContext.hasActiveSubscription
          ? 'Twój abonament jest aktywny'
          : 'Parkuj bez limitu za 99 zł / mies.'}
      </h3>

      <p className="mt-2 text-xs leading-relaxed text-blue-100">
        {bookingContext.hasActiveSubscription
          ? 'Korzystasz ze wszystkich parkingów bez dodatkowych opłat oraz bez limitu aut i rezerwacji.'
          : 'Nielimitowane pojazdy i rezerwacje na wszystkie parkingi bez dodatkowych opłat.'}
      </p>

      <div className="mt-6">
        <Link
          href={user ? '/subscription' : '/register'}
          className="flex w-full items-center justify-center rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-blue-700 shadow-sm transition hover:bg-blue-50"
        >
          {user
            ? bookingContext.hasActiveSubscription
              ? 'Zarządzaj subskrypcją →'
              : 'Aktywuj subskrypcję →'
            : 'Załóż konto i subskrybuj →'}
        </Link>
      </div>
    </div>
  ) : null;

  return (
    <div className="w-full px-4 py-6 sm:px-6 lg:px-8">
      <ParkingDirectory
        initialMaps={initialMaps}
        isAdmin={isAdmin}
        isAuthenticated={Boolean(user)}
        initialVehicles={bookingContext.vehicles}
        hasActiveSubscription={bookingContext.hasActiveSubscription}
        initialFavoriteIds={bookingContext.favoriteIds}
        initialSelectedMapId={initialSelectedMapId ?? null}
        sidebarTop={subscriptionCard}
      />
    </div>
  );
}
