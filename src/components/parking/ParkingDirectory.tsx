'use client';

import { useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  getTodayDateValue,
  ParkingReservationForm,
  type VehicleOption,
} from './ParkingReservationForm';
import { useParkingSearch } from './ParkingSearchContext';

const ParkingCityMap = dynamic(
  () => import('./ParkingCityMap').then((mod) => mod.ParkingCityMap),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[340px] sm:h-[400px] items-center justify-center rounded-2xl border border-zinc-200 bg-white text-sm text-zinc-500 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
        Ładowanie mapy parkingów...
      </div>
    ),
  },
);

export interface ParkingSpotItem {
  id: string;
  label: string;
  isAvailable: boolean;
}

export interface ParkingMapItem {
  id: string;
  name: string;
  location: string;
  totalSpots: number;
  freeSpots: number;
  spots: ParkingSpotItem[];
}

interface ParkingDirectoryProps {
  initialMaps: ParkingMapItem[];
  isAdmin: boolean;
  isAuthenticated: boolean;
  initialVehicles: VehicleOption[];
  hasActiveSubscription: boolean;
  sidebarTop?: React.ReactNode;
}

/** Interactive directory of available parkings with map on the left and sidebar list on the right. */
export function ParkingDirectory({
  initialMaps,
  isAdmin,
  isAuthenticated,
  initialVehicles,
  hasActiveSubscription,
  sidebarTop,
}: ParkingDirectoryProps) {
  const router = useRouter();
  const { searchQuery } = useParkingSearch();
  const [expandedMapId, setExpandedMapId] = useState<string | null>(null);
  const [selectedMapId, setSelectedMapId] = useState<string | null>(null);
  const [todayDate, setTodayDate] = useState<string | null>(null);

  function openParkingPanel(mapId: string, toggleIfAlreadyOpen = false) {
    setSelectedMapId(mapId);
    if (toggleIfAlreadyOpen && expandedMapId === mapId) {
      setExpandedMapId(null);
      return;
    }
    setTodayDate((prev) => prev ?? getTodayDateValue());
    setExpandedMapId(mapId);
  }

  // Admin: formularz dodawania nowego parkingu
  const [newName, setNewName] = useState('');
  const [newLocation, setNewLocation] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const [adminMessage, setAdminMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const filteredMaps = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return initialMaps;
    return initialMaps.filter(
      (map) =>
        map.name.toLowerCase().includes(q) || map.location.toLowerCase().includes(q),
    );
  }, [initialMaps, searchQuery]);

  async function handleCreateParking(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim() || !newLocation.trim()) return;

    setAdminMessage(null);
    setIsCreating(true);
    try {
      const res = await fetch('/api/admin/parking-maps', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newName.trim(),
          location: newLocation.trim(),
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        setAdminMessage({
          type: 'error',
          text: data.message || 'Nie udało się dodać parkingu.',
        });
        return;
      }

      setNewName('');
      setNewLocation('');
      router.refresh();
      setAdminMessage({
        type: 'success',
        text: `Dodano parking "${data.map?.name ?? newName.trim()}".`,
      });
    } catch {
      setAdminMessage({
        type: 'error',
        text: 'Błąd połączenia z serwerem.',
      });
    } finally {
      setIsCreating(false);
    }
  }

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 items-start">
      {/* Lewa kolumna: formularz admina + mapa */}
      <div className="lg:col-span-7 space-y-6">
        {/* Sekcja dodawania parkingu widoczna tylko dla administratora */}
        {isAdmin && (
          <section className="rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-zinc-900 dark:text-zinc-50">
                  Dodaj nowy parking
                </h2>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Nowy parking od razu pojawi się na mapie i liście.
                </p>
              </div>
              <Link
                href="/admin"
                className="text-xs font-semibold text-blue-600 hover:underline dark:text-blue-300"
              >
                Zarządzaj miejscami w Panelu Admina →
              </Link>
            </div>

            {adminMessage && (
              <div
                className={`rounded-lg border px-3.5 py-2.5 text-xs font-medium ${
                  adminMessage.type === 'success'
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300'
                    : 'border-red-200 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300'
                }`}
              >
                {adminMessage.text}
              </div>
            )}

            <form onSubmit={handleCreateParking} className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label
                  htmlFor="parking-name"
                  className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1"
                >
                  Nazwa parkingu
                </label>
                <input
                  id="parking-name"
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="np. Galeria Centrum"
                  className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm text-zinc-900 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-50"
                />
              </div>

              <div>
                <label
                  htmlFor="parking-location"
                  className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1"
                >
                  Lokalizacja / Adres
                </label>
                <input
                  id="parking-location"
                  type="text"
                  required
                  value={newLocation}
                  onChange={(e) => setNewLocation(e.target.value)}
                  placeholder="np. ul. Marszałkowska 10"
                  className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm text-zinc-900 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-50"
                />
              </div>

              <div className="flex items-end">
                <button
                  type="submit"
                  disabled={isCreating}
                  className="w-full rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:opacity-50"
                >
                  {isCreating ? 'Dodawanie...' : '+ Dodaj parking'}
                </button>
              </div>
            </form>
          </section>
        )}

        {/* Interaktywna mapa lokalizacji */}
        <ParkingCityMap
          maps={filteredMaps}
          selectedMapId={selectedMapId}
          onSelectMap={(id) => {
            openParkingPanel(id, false);
            window.setTimeout(() => {
              document
                .getElementById(`parking-card-${id}`)
                ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }, 60);
          }}
        />
      </div>

      {/* Prawa kolumna: karta subskrypcji + lista parkingów pod nią */}
      <aside className="lg:col-span-5 space-y-6">
        {sidebarTop}

        <section className="space-y-4">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
              Dostępne parkingi
              <span className="ml-2 text-sm font-medium text-zinc-500 dark:text-zinc-400">
                ({filteredMaps.length})
              </span>
            </h1>
            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
              Wybierz parking z listy lub na mapie, aby zobaczyć miejsca i zarezerwować postój.
            </p>
          </div>

          {initialMaps.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-zinc-300 bg-white p-8 text-center text-sm text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
              Brak dostępnych parkingów.
            </div>
          ) : filteredMaps.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-zinc-300 bg-white p-8 text-center text-sm text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
              Nie znaleziono parkingów pasujących do „{searchQuery.trim()}”.
            </div>
          ) : (
            <div className="space-y-3">
              {filteredMaps.map((map) => {
                const isExpanded = expandedMapId === map.id;
                const availabilityBadgeClass =
                  map.totalSpots === 0
                    ? 'bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400'
                    : map.freeSpots > 0
                      ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400'
                      : 'bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-400';

                const availabilityLabel =
                  map.totalSpots === 0
                    ? 'Brak miejsc'
                    : map.freeSpots > 0
                      ? `Wolne: ${map.freeSpots} / ${map.totalSpots}`
                      : `Brak wolnych (0 / ${map.totalSpots})`;

                return (
                  <div
                    key={map.id}
                    id={`parking-card-${map.id}`}
                    className={`scroll-mt-24 rounded-2xl border bg-white p-4 sm:p-5 shadow-sm transition dark:bg-zinc-900 ${
                      selectedMapId === map.id
                        ? 'border-blue-600 ring-1 ring-blue-600/20 dark:border-blue-400'
                        : 'border-zinc-200 hover:border-blue-500/40 dark:border-zinc-800'
                    }`}
                  >
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => openParkingPanel(map.id, true)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          openParkingPanel(map.id, true);
                        }
                      }}
                      className="flex cursor-pointer flex-col gap-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="text-base font-bold text-zinc-900 dark:text-zinc-50">
                            {map.name}
                          </h3>
                          <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                            {map.location}
                          </p>
                        </div>
                        <span
                          className={`shrink-0 inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-semibold ${availabilityBadgeClass}`}
                        >
                          {availabilityLabel}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openParkingPanel(map.id, false);
                            document
                              .getElementById('parking-city-map')
                              ?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                          }}
                          className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-600 transition hover:bg-blue-100 dark:border-blue-900/60 dark:bg-blue-950/40 dark:text-blue-300 dark:hover:bg-blue-950/70"
                        >
                          Pokaż na mapie
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openParkingPanel(map.id, true);
                          }}
                          className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-blue-700"
                        >
                          {isAdmin
                            ? isExpanded
                              ? 'Ukryj miejsca'
                              : 'Pokaż miejsca'
                            : isExpanded
                              ? 'Ukryj'
                              : 'Zarezerwuj miejsce'}
                        </button>
                      </div>
                    </div>

                    {isExpanded && todayDate && (
                      <ParkingReservationForm
                        map={map}
                        isAdmin={isAdmin}
                        isAuthenticated={isAuthenticated}
                        vehicles={initialVehicles}
                        hasActiveSubscription={hasActiveSubscription}
                        defaultDate={todayDate}
                      />
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </aside>
    </div>
  );
}
