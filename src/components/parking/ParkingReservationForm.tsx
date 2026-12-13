'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  countReservationDays,
  DAILY_PARKING_PRICE_CENTS,
  DAILY_PARKING_PRICE_PLN,
  formatDayRangePl,
  formatPlnFromCents,
  PAYMENT_METHOD_LABELS,
  PAYMENT_METHODS,
  type PaymentMethod,
} from '@/lib/parking/pricing';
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
  hasActiveSubscription: boolean;
  defaultDate: string;
  onVehicleAdded?: (vehicle: VehicleOption) => void;
}

/** Formats today's local calendar date as `YYYY-MM-DD` for date inputs. */
export function getTodayDateValue(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** Day-only spot picker, vehicle selector, and payment checkout for an expanded parking. */
export function ParkingReservationForm({
  map,
  isAdmin,
  isAuthenticated,
  vehicles,
  hasActiveSubscription,
  defaultDate,
  onVehicleAdded,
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
  const [newVehicleName, setNewVehicleName] = useState('');
  const [newVehiclePlate, setNewVehiclePlate] = useState('');
  const [isAddingVehicle, setIsAddingVehicle] = useState(false);
  const [vehicleError, setVehicleError] = useState<string | null>(null);
  const [startDate, setStartDate] = useState<string>(defaultDate);
  const [endDate, setEndDate] = useState<string>(defaultDate);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('blik');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const selectedSpot = map.spots.find((s) => s.id === selectedSpotId) ?? null;
  const daysCount = countReservationDays(startDate, endDate);
  const totalAmountCents = hasActiveSubscription
    ? 0
    : daysCount * DAILY_PARKING_PRICE_CENTS;

  function handleStartDateChange(value: string) {
    setStartDate(value);
    if (value && endDate && value > endDate) {
      setEndDate(value);
    }
  }

  async function handleQuickAddVehicle(e: React.FormEvent) {
    e.preventDefault();
    if (!newVehicleName.trim() || !newVehiclePlate.trim()) return;

    setVehicleError(null);
    setIsAddingVehicle(true);
    try {
      const res = await fetch('/api/user/vehicles', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newVehicleName.trim(),
          licensePlate: newVehiclePlate.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.vehicle) {
        setVehicleError(data.message || 'Nie udało się dodać pojazdu.');
        return;
      }

      const created: VehicleOption = {
        id: data.vehicle.id,
        name: data.vehicle.name,
        licensePlate: data.vehicle.licensePlate,
      };
      onVehicleAdded?.(created);
      setSelectedVehicleId(created.id);
      setNewVehicleName('');
      setNewVehiclePlate('');
      router.refresh();
    } catch {
      setVehicleError('Błąd połączenia z serwerem.');
    } finally {
      setIsAddingVehicle(false);
    }
  }

  async function handleReserve(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedSpotId || !selectedVehicleId) return;

    if (daysCount <= 0) {
      setStatusMessage({
        type: 'error',
        text: 'Dzień zakończenia nie może być wcześniejszy niż dzień rozpoczęcia.',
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
          startDate,
          endDate,
          paymentMethod,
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
      const paidCents =
        typeof data.payment?.amountCents === 'number'
          ? data.payment.amountCents
          : totalAmountCents;
      const dateLabel = formatDayRangePl(
        `${startDate}T00:00:00.000Z`,
        `${endDate}T23:59:59.999Z`,
      );
      const paymentSummary = hasActiveSubscription
        ? 'opłacono w ramach Abonamentu CoolPark (0 zł)'
        : `opłacono ${formatPlnFromCents(paidCents)} (${PAYMENT_METHOD_LABELS[paymentMethod]})`;

      setSelectedSpotId(nextSpotId);
      setStatusMessage({
        type: 'success',
        text: `Zarezerwowano miejsce ${selectedSpot?.label ?? ''} (${dateLabel}) na parkingu ${map.name}${
          vehicle ? ` dla auta ${vehicle.name} (${vehicle.licensePlate})` : ''
        } — ${paymentSummary}.`,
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

          <div className="grid grid-cols-4 gap-2 sm:grid-cols-5">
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
        <form
          onSubmit={handleQuickAddVehicle}
          className="rounded-xl border border-amber-200 bg-amber-50/60 p-4 space-y-3 dark:border-amber-900/50 dark:bg-amber-950/20"
        >
          <div>
            <p className="text-xs font-semibold text-amber-900 dark:text-amber-200">
              Dodaj swoje pierwsze auto, aby dokończyć rezerwację
            </p>
            <p className="mt-0.5 text-[11px] text-amber-800/90 dark:text-amber-300/90">
              Możesz zapisać pojazd od razu tutaj — bez wychodzenia z mapy.
            </p>
          </div>

          {vehicleError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
              {vehicleError}
            </div>
          )}

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <input
              type="text"
              required
              value={newVehicleName}
              onChange={(e) => setNewVehicleName(e.target.value)}
              placeholder="Marka i model (np. Skoda Octavia)"
              aria-label="Marka i model pojazdu"
              className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs text-zinc-900 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-50"
            />
            <input
              type="text"
              required
              value={newVehiclePlate}
              onChange={(e) => setNewVehiclePlate(e.target.value)}
              placeholder="Nr rejestracyjny (np. WA 88990)"
              aria-label="Numer rejestracyjny pojazdu"
              className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs uppercase text-zinc-900 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-50"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <Link
              href="/vehicles"
              className="text-[11px] font-medium text-zinc-600 hover:underline dark:text-zinc-400"
            >
              Przejdź do Moich pojazdów
            </Link>
            <button
              type="submit"
              disabled={isAddingVehicle}
              className="rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:opacity-50"
            >
              {isAddingVehicle ? 'Zapisywanie...' : '+ Zapisz auto'}
            </button>
          </div>
        </form>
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

          <div className="space-y-3">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label
                  htmlFor={`vehicle-${map.id}`}
                  className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                >
                  Wybierz auto
                </label>
                {hasActiveSubscription && (
                  <Link
                    href="/vehicles"
                    className="text-[11px] font-semibold text-blue-600 hover:underline dark:text-blue-300"
                  >
                    + Dodaj auto
                  </Link>
                )}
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

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor={`starts-${map.id}`}
                  className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1"
                >
                  Od dnia
                </label>
                <input
                  id={`starts-${map.id}`}
                  type="date"
                  min={defaultDate}
                  required
                  value={startDate}
                  onChange={(e) => handleStartDateChange(e.target.value)}
                  className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-50"
                />
              </div>

              <div>
                <label
                  htmlFor={`ends-${map.id}`}
                  className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1"
                >
                  Do dnia
                </label>
                <input
                  id={`ends-${map.id}`}
                  type="date"
                  min={startDate || defaultDate}
                  required
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-50"
                />
              </div>
            </div>
          </div>

          {/* Sekcja płatności */}
          <div className="border-t border-zinc-200/80 pt-3 dark:border-zinc-800 space-y-3">
            {hasActiveSubscription ? (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-xs text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300">
                <span>
                  Masz aktywny <strong>Abonament CoolPark</strong> — rezerwacja na{' '}
                  {daysCount} {daysCount === 1 ? 'dzień' : 'dni'} bez dodatkowych opłat.
                </span>
                <strong className="text-sm">0 zł</strong>
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-600 dark:text-zinc-300">
                  <span>
                    Czas trwania:{' '}
                    <strong>
                      {daysCount} {daysCount === 1 ? 'dzień' : 'dni'}
                    </strong>{' '}
                    ({DAILY_PARKING_PRICE_PLN} zł / dzień)
                  </span>
                  <span>
                    Do zapłaty:{' '}
                    <strong className="text-sm text-zinc-900 dark:text-zinc-50">
                      {formatPlnFromCents(totalAmountCents)}
                    </strong>
                  </span>
                </div>

                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  Bez subskrypcji: limit 1 pojazdu i 1 rezerwacji na dany dzień.
                </p>

                <div className="space-y-2">
                  <span className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                    Metoda płatności
                  </span>
                  <div className="grid grid-cols-3 gap-2">
                    {PAYMENT_METHODS.map((method) => (
                      <button
                        key={method}
                        type="button"
                        onClick={() => setPaymentMethod(method)}
                        className={`rounded-lg border px-3 py-2 text-xs font-semibold transition ${
                          paymentMethod === method
                            ? 'border-blue-600 bg-blue-50 text-blue-600 dark:border-blue-400 dark:bg-blue-950/40 dark:text-blue-300'
                            : 'border-zinc-200 bg-white text-zinc-700 hover:border-zinc-300 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300'
                        }`}
                      >
                        {PAYMENT_METHOD_LABELS[method]}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}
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
              disabled={isSubmitting || !selectedSpotId || !selectedVehicleId || daysCount <= 0}
              className="rounded-lg bg-blue-600 px-5 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:opacity-50"
            >
              {isSubmitting
                ? 'Przetwarzanie płatności...'
                : hasActiveSubscription
                  ? 'Potwierdź rezerwację (0 zł)'
                  : `Zapłać ${formatPlnFromCents(totalAmountCents)} i zarezerwuj`}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
