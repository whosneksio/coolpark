import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth/session';

export default async function SubscriptionLayout({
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
      <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
        <div className="mb-8 border-b border-zinc-200 pb-5 dark:border-zinc-800">
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
            Aktywacja Subskrypcji
          </h1>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            Potwierdź szczegóły i uruchom swój miesięczny abonament CoolPark.
          </p>
        </div>
        {children}
      </div>
    </div>
  );
}
