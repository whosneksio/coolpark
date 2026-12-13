import { LoginRequiredPrompt } from '@/components/auth/LoginRequiredPrompt';
import { getCurrentUser } from '@/lib/auth/session';

export default async function FavoritesLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser().catch(() => null);

  return (
    <div className="flex-1 bg-zinc-50 dark:bg-zinc-950">
      <div className="w-full px-4 py-6 sm:px-6 lg:px-8">
        <div className="mb-8 border-b border-zinc-200 pb-5 dark:border-zinc-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
              Ulubione Parkingi
            </h1>
            <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
              Przeglądaj swoje zapisane lokalizacje i dostępność miejsc.
            </p>
          </div>
          {user && (
            <div className="inline-flex items-center gap-2 rounded-lg bg-blue-50 px-3.5 py-1.5 text-xs font-semibold text-blue-700 dark:bg-blue-950/40 dark:text-blue-300">
              Konto aktywne ✓
            </div>
          )}
        </div>
        {user ? (
          children
        ) : (
          <LoginRequiredPrompt
            title="Zaloguj się, aby zobaczyć ulubione parkingi"
            description="Musisz się zalogować, aby dodawać parkingi do ulubionych i wygodnie śledzić dostępność miejsc."
          />
        )}
      </div>
    </div>
  );
}
