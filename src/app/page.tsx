import Link from 'next/link';
import { getCurrentUser } from '@/lib/auth/session';

export default async function Home() {
  const user = await getCurrentUser().catch(() => null);

  return (
    <div className="w-full px-4 py-6 sm:px-6 lg:px-8">
      <div className="grid grid-cols-1 gap-8 md:grid-cols-12 items-start">
        {/* Lewa kolumna */}
        <div className="md:col-span-8 space-y-8" />

        {/* Prawa kolumna (z boku): Reklama subskrypcji */}
        <aside className="md:col-span-4">
          <div className="rounded-2xl border border-blue-500/30 bg-gradient-to-br from-blue-600 to-blue-700 p-6 text-white shadow-lg">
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
                href={user ? '/subscription' : '/register'}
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
