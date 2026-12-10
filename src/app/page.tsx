import Link from 'next/link';
import { getCurrentUser } from '@/lib/auth/session';

export default async function Home() {
  const user = await getCurrentUser().catch(() => null);

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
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
        <div className="mt-8 flex flex-wrap items-center gap-4">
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
  );
}
