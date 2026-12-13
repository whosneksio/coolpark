'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

interface ParkingMap {
  id: string;
  name: string;
  location: string;
  totalSpots: number;
  freeSpots: number;
}

export default function FavoritesPage() {
  const [maps, setMaps] = useState<ParkingMap[]>([]);
  const [favoriteIds, setFavoriteIds] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let ignore = false;
    Promise.all([
      fetch('/api/parking-maps').then((r) => r.json()),
      fetch('/api/user/favorites').then((r) => r.json()),
    ])
      .then(([resMaps, resFavs]) => {
        if (ignore) return;
        if (resMaps.maps) setMaps(resMaps.maps);
        if (resFavs.favoriteIds) setFavoriteIds(resFavs.favoriteIds);
      })
      .catch((err) => console.error('Błąd pobierania ulubionych:', err))
      .finally(() => {
        if (!ignore) setIsLoading(false);
      });

    return () => {
      ignore = true;
    };
  }, []);

  async function toggleFavorite(mapId: string) {
    try {
      const res = await fetch('/api/user/favorites', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mapId }),
      });
      if (res.ok) {
        const data = await res.json();
        setFavoriteIds(data.favoriteIds);
      }
    } catch {
      alert('Błąd aktualizacji ulubionych');
    }
  }

  if (isLoading) {
    return (
      <div className="py-20 text-center text-sm text-zinc-500">
        Ładowanie ulubionych parkingów...
      </div>
    );
  }

  const favoriteMaps = maps.filter((m) => favoriteIds.includes(m.id));
  const otherMaps = maps.filter((m) => !favoriteIds.includes(m.id));

  return (
    <div className="max-w-5xl space-y-6">
      <div className="rounded-2xl border border-zinc-200 bg-white p-6 sm:p-8 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-lg font-bold text-zinc-900 dark:text-zinc-50">
              Twoje Ulubione Parkingi ({favoriteMaps.length})
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
              Najczęściej odwiedzane lokalizacje z podglądem wolnych miejsc w czasie rzeczywistym.
            </p>
          </div>
          <span className="text-amber-500 text-2xl">★</span>
        </div>

        {favoriteMaps.length === 0 ? (
          <div className="rounded-xl border border-dashed border-zinc-200 p-8 text-center text-xs text-zinc-400 dark:border-zinc-800">
            Nie masz jeszcze ulubionych parkingów. Kliknij gwiazdkę przy dowolnym parkingu poniżej, aby dodać go do tej listy.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-8">
            {favoriteMaps.map((map) => (
              <div
                key={map.id}
                className="flex flex-col justify-between p-5 rounded-xl border border-amber-200 bg-amber-50/20 dark:border-amber-900/40 dark:bg-amber-950/10 shadow-sm transition hover:shadow-md"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">{map.name}</h3>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">{map.location}</p>
                  </div>
                  <button
                    onClick={() => toggleFavorite(map.id)}
                    className="text-amber-500 hover:text-amber-600 text-lg transition ml-2"
                    title="Usuń z ulubionych"
                  >
                    ★
                  </button>
                </div>
                <div className="mt-5 flex items-center justify-between border-t border-zinc-100 dark:border-zinc-800/80 pt-3 gap-2">
                  <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                    ● Wolnych: {map.freeSpots} z {map.totalSpots}
                  </span>
                  <Link
                    href={`/?parking=${map.id}`}
                    className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-700"
                  >
                    Zarezerwuj miejsce →
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* POZOSTAŁE PARKINGI */}
        {otherMaps.length > 0 && (
          <div className="pt-6 border-t border-zinc-100 dark:border-zinc-800">
            <h3 className="text-xs font-semibold text-zinc-500 uppercase tracking-wider mb-4">
              Wszystkie pozostałe parkingi
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {otherMaps.map((map) => (
                <div
                  key={map.id}
                  className="flex items-center justify-between p-4 rounded-xl border border-zinc-200 bg-zinc-50/50 dark:border-zinc-800 dark:bg-zinc-800/30"
                >
                  <div>
                    <div className="text-xs font-bold text-zinc-900 dark:text-zinc-100">{map.name}</div>
                    <div className="text-[11px] text-zinc-500">{map.location}</div>
                    <div className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium mt-1">
                      {map.freeSpots} / {map.totalSpots} wolnych miejsc
                    </div>
                  </div>
                  <button
                    onClick={() => toggleFavorite(map.id)}
                    className="text-zinc-300 hover:text-amber-500 text-xl transition p-1"
                    title="Dodaj do ulubionych"
                  >
                    ☆
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
