import Link from 'next/link';
import { getCurrentUser } from '@/lib/auth/session';

export default async function Home() {
  const user = await getCurrentUser().catch(() => null);

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
      <div className="grid grid-cols-1 gap-8 md:grid-cols-12 items-start">
        {/* Lewa kolumna: Tutorial + CTA dla niezalogowanych */}
        <div className="md:col-span-8 space-y-8">
          <section className="space-y-4">
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-blue-500/10 px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                Tutorial
              </span>
              <h2 className="text-sm font-medium text-zinc-500 dark:text-zinc-400">
                Jak korzystać z CoolPark
              </h2>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 text-left">
              <div className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900 shadow-sm">
                <div className="text-base font-bold text-blue-600 mb-1.5">01. Znajdź miejsce</div>
                <p className="text-sm text-zinc-600 dark:text-zinc-400">
                  Przeglądaj mapy parkingowe i sprawdzaj dostępność wolnych miejsc na bieżąco.
                </p>
              </div>
              <div className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900 shadow-sm">
                <div className="text-base font-bold text-blue-600 mb-1.5">02. Zarezerwuj</div>
                <p className="text-sm text-zinc-600 dark:text-zinc-400">
                  Wybierz ramy czasowe, dodaj swój pojazd i bezpiecznie zarezerwuj miejsce online.
                </p>
              </div>
              <div className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900 shadow-sm">
                <div className="text-base font-bold text-blue-600 mb-1.5">03. Parkuj bez stresu</div>
                <p className="text-sm text-zinc-600 dark:text-zinc-400">
                  Twoje miejsce czeka na Ciebie w wyznaczonych godzinach bez krążenia po parkingu.
                </p>
              </div>
            </div>
          </section>

          {!user && (
            <div className="flex flex-wrap items-center gap-4">
              <Link
                href="/register"
                className="rounded-lg bg-blue-600 px-6 py-3 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 transition"
              >
                Rozpocznij teraz
              </Link>
              <Link
                href="/login"
                className="rounded-lg border border-zinc-300 px-6 py-3 text-sm font-semibold text-zinc-700 hover:bg-zinc-100 transition dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
              >
                Zaloguj się
              </Link>
            </div>
          )}
        </div>

        {/* Prawa kolumna (z boku): Reklama subskrypcji */}
        <aside className="md:col-span-4">
          <div className="rounded-2xl border border-blue-500/30 bg-gradient-to-br from-blue-600 to-indigo-700 p-6 text-white shadow-lg">
            <div className="inline-flex items-center rounded-full bg-white/15 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-blue-50">
              ★ Abonament CoolPark
            </div>

            <h3 className="mt-4 text-xl font-extrabold leading-snug">
              Parkuj bez limitu za 99 zł / mies.
            </h3>

            <p className="mt-2 text-xs leading-relaxed text-blue-100">
              Jedna prosta subskrypcja na wszystkie parkingi z gwarantowanym miejscem i bez dodatkowych opłat.
            </p>

            <div className="mt-6">
              <Link
                href={user ? '/dashboard#subskrypcje' : '/register'}
                className="flex w-full items-center justify-center rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-blue-700 shadow-sm transition hover:bg-blue-50"
              >
                {user ? 'Aktywuj subskrypcję →' : 'Załóż konto i subskrybuj →'}
              </Link>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
