'use client';

import { startTransition } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useParkingSearch } from '@/components/parking/ParkingSearchContext';

interface User {
  id: string;
  email: string;
  name: string | null;
  isAdmin?: boolean;
}

interface NavbarProps {
  user: User | null;
}

export function Navbar({ user }: NavbarProps) {
  const router = useRouter();
  const pathname = usePathname();
  const { searchQuery, setSearchQuery } = useParkingSearch();

  function handleSearchChange(value: string) {
    setSearchQuery(value);
    if (pathname !== '/' && value.trim().length > 0) {
      router.push('/');
    }
  }

  async function handleLogout() {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
      startTransition(() => {
        router.push('/login');
        router.refresh();
      });
    } catch (err) {
      console.error('Błąd wylogowania:', err);
    }
  }

  const linkClass = (href: string) =>
    `whitespace-nowrap rounded-md px-2.5 py-1.5 transition-colors ${
      pathname === href
        ? 'bg-blue-50 font-semibold text-blue-600 dark:bg-blue-950/50 dark:text-blue-400'
        : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800/60 dark:hover:text-zinc-50'
    }`;

  const navLinks = (
    <>
      <Link href="/" className={linkClass('/')}>
        Parkingi
      </Link>
      <Link href="/dashboard" className={linkClass('/dashboard')}>
        Moje konto
      </Link>
      <Link href="/favorites" className={linkClass('/favorites')}>
        Ulubione parkingi
      </Link>
      <Link href="/vehicles" className={linkClass('/vehicles')}>
        Moje pojazdy
      </Link>
      {user?.isAdmin && (
        <Link
          href="/admin"
          className={`whitespace-nowrap rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors ${
            pathname === '/admin'
              ? 'bg-amber-500/25 text-amber-700 dark:text-amber-300'
              : 'bg-amber-500/10 text-amber-600 hover:bg-amber-500/20 dark:text-amber-400'
          }`}
        >
          Panel Admina
        </Link>
      )}
    </>
  );

  const searchInput = (
    <div className="relative w-full">
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400"
        aria-hidden="true"
      >
        <circle cx="11" cy="11" r="8" />
        <path d="m21 21-4.3-4.3" />
      </svg>
      <input
        type="search"
        value={searchQuery}
        onChange={(e) => handleSearchChange(e.target.value)}
        aria-label="Szukaj parkingu"
        placeholder="Szukaj parkingu po nazwie lub adresie..."
        className="w-full rounded-lg border border-zinc-200 bg-zinc-50 py-1.5 pl-8 pr-8 text-xs text-zinc-900 shadow-sm transition placeholder:text-zinc-400 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-50 dark:focus:bg-zinc-800"
      />
      {searchQuery && (
        <button
          type="button"
          onClick={() => setSearchQuery('')}
          aria-label="Wyczyść wyszukiwanie"
          className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-[11px] text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200"
        >
          ✕
        </button>
      )}
    </div>
  );

  return (
    <header className="sticky top-0 z-40 w-full border-b border-zinc-200 bg-white/80 backdrop-blur-md dark:border-zinc-800 dark:bg-zinc-950/80">
      <div className="flex h-16 w-full items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-4 lg:gap-6 shrink-0">
          <Link href="/" className="flex items-center gap-2 shrink-0">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-600 font-bold text-white shadow-sm shadow-blue-500/20">
              P
            </div>
            <span className="text-xl font-bold tracking-tight text-zinc-900 dark:text-white">
              Cool<span className="text-blue-600 dark:text-white">Park</span>
            </span>
          </Link>

          <nav className="hidden md:flex items-center gap-1 lg:gap-2 text-sm font-medium">
            {navLinks}
          </nav>
        </div>

        {/* Wyszukiwarka w headerze */}
        <div className="hidden sm:block flex-1 max-w-xs lg:max-w-sm min-w-0">
          {searchInput}
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {user ? (
            <div className="flex items-center gap-3">
              <Link
                href="/dashboard"
                className="hidden xl:inline-block max-w-[160px] truncate text-sm font-medium text-zinc-700 hover:text-blue-600 dark:text-zinc-300 dark:hover:text-blue-400"
              >
                {user.name || user.email}
              </Link>
              <button
                onClick={handleLogout}
                className="rounded-lg border border-zinc-300 px-3 py-1.5 text-xs font-medium text-zinc-700 transition hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
              >
                Wyloguj się
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                href="/login"
                className="rounded-lg px-3.5 py-1.5 text-sm font-medium text-zinc-700 transition hover:text-zinc-950 dark:text-zinc-300 dark:hover:text-white"
              >
                Logowanie
              </Link>
              <Link
                href="/register"
                className="rounded-lg bg-blue-600 px-3.5 py-1.5 text-sm font-medium text-white shadow-sm transition hover:bg-blue-700"
              >
                Rejestracja
              </Link>
            </div>
          )}
        </div>
      </div>

      {/* Wyszukiwarka na wąskich ekranach */}
      <div className="sm:hidden border-t border-zinc-100 px-4 py-2 dark:border-zinc-800/80">
        {searchInput}
      </div>

      {/* Pasek zakładek widoczny na węższych ekranach / oknach */}
      <nav className="flex md:hidden items-center gap-2 overflow-x-auto border-t border-zinc-100 px-4 py-2 text-sm font-medium dark:border-zinc-800/80">
        {navLinks}
      </nav>
    </header>
  );
}
