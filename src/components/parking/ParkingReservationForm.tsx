'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { ParkingMapItem } from './ParkingDirectory';

export interface VehicleOption {
  id: string;
  name: string;
  licensePlate: string;
}

interface ParkingReservationFormProps {
  map: ParkingMapItem;
  isAdmin: boolean;
  isAuthenticated: boolean;
  vehicles: VehicleOption[];
  defaultStartsAt: string;
  defaultEndsAt: string;
}

/** Formats a Date object as a local `YYYY-MM-DDTHH:mm` string for `datetime-local` inputs. */
export function toDateTimeLocalValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** Returns default reservation start/end strings rounded up to the next 15-minute slot. */
export function getDefaultReservationWindow(): { startsAt: string; endsAt: string } {
  const start = new Date();
  start.setSeconds(0, 0);
  const remainder = start.getMinutes() % 15;
  start.setMinutes(start.getMinutes() + (remainder === 0 ? 15 : 15 - remainder));

  const end = new Date(start.getTime() + 2 * 60 * 60 * 1000);
  return {
    startsAt: toDateTimeLocalValue(start),
    endsAt: toDateTimeLocalValue(end),
  };
}

/** Spot picker, vehicle selector, and time-window reservation form for an expanded parking. */
export function ParkingReservationForm({
  map,
  isAdmin,
  isAuthenticated,
  vehicles,
  defaultStartsAt,
  defaultEndsAt,
}: ParkingReservationFormProps) {
  const router = useRouter();
  const canReserve = isAuthenticated && !isAdmin;
  const firstAvailableSpotId = canReserve
    ? (map.spots.find((spot) => spot.isAvailable)?.id ?? null)
    : null;

  const [selectedSpotId, setSelectedSpotId] = useState<string | null>(
    firstAvailableSpotId,
  );
  const [selectedVehicleId, setSelectedVehicleId] = useState<string>(
    vehicles[0]?.id ?? '',
  );
  const [startsAt, setStartsAt] = useState<string>(defaultStartsAt);
  const [endsAt, setEndsAt] = useState<string>(defaultEndsAt);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const selectedSpot = map.spots.find((s) => s.id === selectedSpotId) ?? null;

  async function handleReserve(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedSpotId || !selectedVehicleId) return;

    const startDate = new Date(startsAt);
    const endDate = new Date(endsAt);
    if (
      Number.isNaN(startDate.getTime()) ||
      Number.isNaN(endDate.getTime()) ||
      endDate.getTime() <= startDate.getTime()
    ) {
      setStatusMessage({
        type: 'error',
        text: 'Godzina zakończenia rezerwacji musi być późniejsza niż rozpoczęcia.',
      });
      return;
    }

    setStatusMessage(null);
    setIsSubmitting(true);
    try {
      const res = await fetch('/api/user/reservations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          parkingSpotId: selectedSpotId,
          vehicleId: selectedVehicleId,
          startsAt: startDate.toISOString(),
          endsAt: endDate.toISOString(),
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        setStatusMessage({
          type: 'error',
          text: data.message || 'Nie udało się utworzyć rezerwacji.',
        });
        return;
      }

      const vehicle = vehicles.find((v) => v.id === selectedVehicleId);
      const nextSpotId =
        map.spots.find((s) => s.id !== selectedSpotId && s.isAvailable)?.id ?? null;
      setSelectedSpotId(nextSpotId);
      setStatusMessage({
        type: 'success',
        text: `Zarezerwowano miejsce ${selectedSpot?.label ?? ''} na parkingu ${map.name}${
          vehicle ? ` dla auta ${vehicle.name} (${vehicle.licensePlate})` : ''
        }.`,
      });
      router.refresh();
    } catch {
      setStatusMessage({
        type: 'error',
        text: 'Błąd połączenia z serwerem.',
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="mt-4 border-t border-zinc-100 pt-4 dark:border-zinc-800 space-y-4">
      {map.spots.length === 0 ? (
        <p className="text-xs text-zinc-500 dark:text-zinc-400">
          Ten parking nie ma jeszcze dodanych miejsc postojowych.
        </p>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
              {canReserve
                ? 'Wybierz wolne miejsce postojowe:'
                : 'Dostępne miejsca postojowe:'}
            </span>
            {canReserve && selectedSpot && (
              <span className="text-xs font-semibold text-blue-600 dark:text-blue-300">
                Wybrane miejsce: {selectedSpot.label}
              </span>
            )}
          </div>

          <div className="grid grid-cols-3 gap-2 sm:grid-cols-6 md:grid-cols-8">
            {map.spots.map((spot) => {
              const isSelected = canReserve && selectedSpotId === spot.id;
              return (
                <button
                  key={spot.id}
                  type="button"
                  disabled={!canReserve || !spot.isAvailable}
                  onClick={() => {
                    if (!canReserve) return;
                    setSelectedSpotId(spot.id);
                    setStatusMessage(null);
                  }}
                  className={`flex flex-col items-center justify-center rounded-lg border px-2 py-2 text-center transition ${
                    !spot.isAvailable
                      ? 'cursor-not-allowed border-red-200 bg-red-50/50 text-red-900 opacity-75 dark:border-red-900/60 dark:bg-red-950/20 dark:text-red-300'
                      : isSelected
                        ? 'border-blue-600 bg-blue-600 text-white shadow-sm ring-2 ring-blue-600/25'
                        : canReserve
                          ? 'border-emerald-200 bg-emerald-50/50 text-emerald-900 hover:border-blue-500 dark:border-emerald-900/60 dark:bg-emerald-950/20 dark:text-emerald-300'
                          : 'cursor-default border-emerald-200 bg-emerald-50/50 text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/20 dark:text-emerald-300'
                  }`}
                >
                  <span className="text-xs font-bold">{spot.label}</span>
                  <span className="text-[10px] opacity-80">
                    {!spot.isAvailable ? 'Zajęte' : isSelected ? 'Wybrane' : 'Wolne'}
                  </span>
                </button>
              );
            })}
          </div>
        </>
      )}

      {/* Formularz rezerwacji lub komunikat o logowaniu / widoku admina */}
      {isAdmin ? (
        <div className="flex flex-col gap-3 rounded-xl border border-zinc-200 bg-zinc-50 p-4 sm:flex-row sm:items-center sm:justify-between dark:border-zinc-800 dark:bg-zinc-800/40">
          <p className="text-xs text-zinc-600 dark:text-zinc-300">
            Konto administratora służy do zarządzania parkingami i miejscami — rezerwacje mogą składać tylko użytkownicy.
          </p>
          <Link
            href="/admin"
            className="shrink-0 rounded-lg border border-zinc-300 px-3.5 py-1.5 text-xs font-semibold text-zinc-700 transition hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            Zarządzaj w Panelu Admina →
          </Link>
        </div>
      ) : !isAuthenticated ? (
        <div className="flex flex-col gap-3 rounded-xl border border-zinc-200 bg-zinc-50 p-4 sm:flex-row sm:items-center sm:justify-between dark:border-zinc-800 dark:bg-zinc-800/40">
          <p className="text-xs text-zinc-600 dark:text-zinc-300">
            Zaloguj się, aby zarezerwować wybrane miejsce i przypisać swój pojazd.
          </p>
          <div className="flex shrink-0 items-center gap-2">
            <Link
              href="/login"
              className="rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-700"
            >
              Zaloguj się
            </Link>
            <Link
              href="/register"
              className="rounded-lg border border-zinc-300 px-3.5 py-1.5 text-xs font-semibold text-zinc-700 transition hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              Załóż konto
            </Link>
          </div>
        </div>
      ) : map.spots.length === 0 || !firstAvailableSpotId ? (
        <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-4 text-xs text-zinc-500 dark:border-zinc-800 dark:bg-zinc-800/40 dark:text-zinc-400">
          Brak wolnych miejsc dostępnych do rezerwacji na tym parkingu.
        </div>
      ) : vehicles.length === 0 ? (
        <div className="flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50/60 p-4 sm:flex-row sm:items-center sm:justify-between dark:border-amber-900/50 dark:bg-amber-950/20">
          <p className="text-xs text-amber-900 dark:text-amber-200">
            Aby zarezerwować miejsce, musisz najpierw dodać przynajmniej jedno auto do swojego konta.
          </p>
          <Link
            href="/vehicles"
            className="shrink-0 rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-700"
          >
            Dodaj auto →
          </Link>
        </div>
      ) : (
        <form
          onSubmit={handleReserve}
          className="rounded-xl border border-zinc-200 bg-zinc-50/70 p-4 space-y-4 dark:border-zinc-800 dark:bg-zinc-800/30"
        >
          {statusMessage && (
            <div
              className={`rounded-lg border px-3.5 py-2.5 text-xs font-medium ${
                statusMessage.type === 'success'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300'
                  : 'border-red-200 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300'
              }`}
            >
              {statusMessage.text}{' '}
              {statusMessage.type === 'success' && (
                <Link href="/dashboard#rezerwacje" className="underline font-semibold">
                  Zobacz w Moje konto →
                </Link>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label
                  htmlFor={`vehicle-${map.id}`}
                  className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                >
                  Wybierz auto
                </label>
                <Link
                  href="/vehicles"
                  className="text-[11px] font-semibold text-blue-600 hover:underline dark:text-blue-300"
                >
                  + Dodaj auto
                </Link>
              </div>
              <select
                id={`vehicle-${map.id}`}
                value={selectedVehicleId}
                onChange={(e) => setSelectedVehicleId(e.target.value)}
                required
                className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-50"
              >
                {vehicles.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name} ({v.licensePlate})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor={`starts-${map.id}`}
                className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1"
              >
                Od kiedy
              </label>
              <input
                id={`starts-${map.id}`}
                type="datetime-local"
                required
                value={startsAt}
                onChange={(e) => setStartsAt(e.target.value)}
                className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-50"
              />
            </div>

            <div>
              <label
                htmlFor={`ends-${map.id}`}
                className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1"
              >
                Do kiedy
              </label>
              <input
                id={`ends-${map.id}`}
                type="datetime-local"
                required
                value={endsAt}
                onChange={(e) => setEndsAt(e.target.value)}
                className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-50"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <span className="text-xs text-zinc-500 dark:text-zinc-400">
              Wybrane miejsce:{' '}
              <strong className="text-zinc-900 dark:text-zinc-100">
                {selectedSpot?.label ?? 'brak'}
              </strong>
            </span>
            <button
              type="submit"
              disabled={isSubmitting || !selectedSpotId || !selectedVehicleId}
              className="rounded-lg bg-blue-600 px-5 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:opacity-50"
            >
              {isSubmitting ? 'Rezerwowanie...' : 'Zarezerwuj miejsce'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
