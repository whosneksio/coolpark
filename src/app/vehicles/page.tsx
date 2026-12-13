'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';

interface Vehicle {
  id: string;
  name: string;
  licensePlate: string;
}

export default function VehiclesPage() {
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [hasActiveSubscription, setHasActiveSubscription] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Formularz nowego pojazdu
  const [vehName, setVehName] = useState('');
  const [vehPlate, setVehPlate] = useState('');
  const [isAddingVeh, setIsAddingVeh] = useState(false);

  const loadVehicles = useCallback(async () => {
    try {
      const res = await fetch('/api/user/vehicles');
      const data = await res.json();
      if (data.vehicles) setVehicles(data.vehicles);
    } catch (err) {
      console.error('Błąd pobierania pojazdów:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let ignore = false;
    Promise.all([
      fetch('/api/user/vehicles').then((res) => res.json()),
      fetch('/api/user/subscription').then((res) => res.json()),
    ])
      .then(([vehData, subData]) => {
        if (ignore) return;
        if (vehData.vehicles) setVehicles(vehData.vehicles);
        if (
          subData.subscription &&
          new Date(subData.subscription.endsAt).getTime() > Date.now()
        ) {
          setHasActiveSubscription(true);
        }
      })
      .catch((err) => console.error(err))
      .finally(() => {
        if (!ignore) setIsLoading(false);
      });

    return () => {
      ignore = true;
    };
  }, []);

  async function handleAddVehicle(e: React.FormEvent) {
    e.preventDefault();
    if (!vehName.trim() || !vehPlate.trim()) return;

    setErrorMessage(null);
    setIsAddingVeh(true);
    try {
      const res = await fetch('/api/user/vehicles', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: vehName, licensePlate: vehPlate }),
      });
      if (res.ok) {
        setVehName('');
        setVehPlate('');
        await loadVehicles();
      } else {
        const data = await res.json();
        setErrorMessage(data.message || 'Błąd dodawania pojazdu');
      }
    } finally {
      setIsAddingVeh(false);
    }
  }

  async function handleDeleteVehicle(id: string) {
    if (!confirm('Czy na pewno chcesz usunąć ten pojazd?')) return;
    try {
      const res = await fetch(`/api/user/vehicles/${id}`, { method: 'DELETE' });
      if (res.ok) await loadVehicles();
    } catch {
      alert('Błąd połączenia');
    }
  }

  if (isLoading) {
    return (
      <div className="py-20 text-center text-sm text-zinc-500">
        Ładowanie Twoich pojazdów...
      </div>
    );
  }

  return (
    <div className="max-w-3xl space-y-6">
      <div className="rounded-2xl border border-zinc-200 bg-white p-6 sm:p-8 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
        <h2 className="text-lg font-bold text-zinc-900 dark:text-zinc-50 mb-1">
          Twoje Auta ({vehicles.length})
        </h2>
        <p className="text-xs text-zinc-500 dark:text-zinc-400 mb-6">
          Zapisane pojazdy powiązane z Twoim kontem.
          {!hasActiveSubscription && ' Bez aktywnej subskrypcji limit wynosi 1 pojazd.'}
        </p>

        {errorMessage && (
          <div className="mb-5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
            {errorMessage}
          </div>
        )}

        {/* Formularz dodawania pojazdu lub informacja o limicie bez subskrypcji */}
        {!hasActiveSubscription && vehicles.length >= 1 ? (
          <div className="mb-8 flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50/60 p-4 sm:flex-row sm:items-center sm:justify-between dark:border-amber-900/50 dark:bg-amber-950/20">
            <div className="space-y-1">
              <p className="text-xs font-semibold text-amber-900 dark:text-amber-200">
                Osiągnięto limit 1 pojazdu dla konta bez subskrypcji
              </p>
              <p className="text-xs text-amber-800/90 dark:text-amber-300/90">
                Usuń obecne auto, aby dodać inne, albo aktywuj Abonament CoolPark, aby dodawać wiele pojazdów.
              </p>
            </div>
            <Link
              href="/subscription"
              className="shrink-0 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-700"
            >
              Aktywuj subskrypcję →
            </Link>
          </div>
        ) : (
          <form onSubmit={handleAddVehicle} className="space-y-4 mb-8">
          <div>
            <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
              Marka i model
            </label>
            <input
              type="text"
              required
              value={vehName}
              onChange={(e) => setVehName(e.target.value)}
              placeholder="np. Toyota Yaris"
              className="w-full rounded-lg border border-zinc-300 px-3.5 py-2.5 text-sm text-zinc-900 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-50"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
              Numer rejestracyjny
            </label>
            <input
              type="text"
              required
              value={vehPlate}
              onChange={(e) => setVehPlate(e.target.value)}
              placeholder="np. WI 12345"
              className="w-full rounded-lg border border-zinc-300 px-3.5 py-2.5 text-sm text-zinc-900 shadow-sm uppercase focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-50"
            />
          </div>
          <button
            type="submit"
            disabled={isAddingVeh}
            className="w-full rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 disabled:opacity-50 transition"
          >
            {isAddingVeh ? 'Dodawanie...' : '+ Dodaj auto'}
          </button>
        </form>
        )}

        {/* Lista aut */}
        {vehicles.length === 0 ? (
          <div className="rounded-xl border border-dashed border-zinc-200 p-8 text-center text-sm text-zinc-400 dark:border-zinc-800">
            Nie masz jeszcze dodanego żadnego auta. Skorzystaj z formularza powyżej.
          </div>
        ) : (
          <div className="space-y-3">
            {vehicles.map((v) => (
              <div
                key={v.id}
                className="flex items-center justify-between p-4 rounded-xl border border-zinc-200/80 bg-zinc-50/70 dark:border-zinc-800 dark:bg-zinc-800/40 transition hover:shadow-sm"
              >
                <div className="flex items-center gap-3.5">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-400 text-lg">
                    🚗
                  </div>
                  <div>
                    <div className="text-sm font-bold text-zinc-900 dark:text-zinc-100">{v.name}</div>
                    <div className="text-xs font-mono text-zinc-500 tracking-wider">
                      {v.licensePlate}
                    </div>
                  </div>
                </div>
                <button
                  onClick={() => handleDeleteVehicle(v.id)}
                  className="text-xs text-zinc-400 hover:text-red-600 transition p-2 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/40"
                  title="Usuń auto"
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
