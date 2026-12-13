import Link from 'next/link';

interface LoginRequiredPromptProps {
  title: string;
  description: string;
}

/** Displays a prompt asking unauthenticated users to sign in or register. */
export function LoginRequiredPrompt({ title, description }: LoginRequiredPromptProps) {
  return (
    <div className="max-w-xl rounded-2xl border border-zinc-200 bg-white p-6 sm:p-8 shadow-sm dark:border-zinc-800 dark:bg-zinc-900 space-y-5">
      <div className="space-y-2">
        <span className="inline-flex items-center rounded-full bg-blue-500/10 px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-300">
          Wymagane logowanie
        </span>
        <h2 className="text-lg font-bold text-zinc-900 dark:text-zinc-50">{title}</h2>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">{description}</p>
      </div>

      <div className="flex flex-wrap items-center gap-3 pt-1">
        <Link
          href="/login"
          className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700"
        >
          Zaloguj się
        </Link>
        <Link
          href="/register"
          className="rounded-lg border border-zinc-300 px-5 py-2.5 text-sm font-semibold text-zinc-700 transition hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
        >
          Załóż konto
        </Link>
      </div>
    </div>
  );
}
