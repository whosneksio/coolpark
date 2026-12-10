import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth/session';

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser().catch(() => null);

  if (!user) {
    redirect('/login');
  }

  return (
    <div className="flex-1 bg-zinc-50 dark:bg-zinc-950">
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        <div className="mb-8 border-b border-zinc-200 pb-5 dark:border-zinc-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
              Moje Konto
            </h1>
            <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
              Szczegółowe informacje o Twoim profilu i ustawienia bezpieczeństwa.
            </p>
          </div>
          <div className="inline-flex items-center gap-2 rounded-lg bg-emerald-50 px-3.5 py-1.5 text-xs font-semibold text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
            ● Konto aktywne i zweryfikowane
          </div>
        </div>
        {children}
      </div>
    </div>
  );
}
