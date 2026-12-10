'use client';

import { useEffect, useState } from 'react';

interface UserProfile {
  id: string;
  email: string;
  name: string | null;
  emailVerified: boolean;
  isAdmin: boolean;
  createdAt: string;
}

interface SubscriptionPlan {
  id: string;
  name: string;
  pricePln: number;
  durationDays: number;
  popular?: boolean;
  description: string;
  features: string[];
}

interface UserSubscription {
  id: string;
  startsAt: string;
  endsAt: string;
  status: string;
  amountCents: number;
}

export default function DashboardPage() {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [subscription, setSubscription] = useState<UserSubscription | null>(null);
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Modal zmiany hasła
  const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordStatus, setPasswordStatus] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [isChangingPassword, setIsChangingPassword] = useState(false);

  // Subskrybowanie
  const [subscribingId, setSubscribingId] = useState<string | null>(null);

  useEffect(() => {
    let ignore = false;
    Promise.all([
      fetch('/api/auth/me').then((r) => r.json()),
      fetch('/api/user/subscription').then((r) => r.json()),
    ])
      .then(([userRes, subRes]) => {
        if (ignore) return;
        if (userRes.user) setProfile(userRes.user);
        if (subRes.subscription) setSubscription(subRes.subscription);
        if (subRes.plans) setPlans(subRes.plans);
      })
      .catch((err) => console.error(err))
      .finally(() => {
        if (!ignore) setIsLoading(false);
      });

    return () => {
      ignore = true;
    };
  }, []);

  async function handleSubscribe(planId: string) {
    if (!confirm('Czy chcesz aktywować wybraną subskrypcję?')) return;
    setSubscribingId(planId);
    try {
      const res = await fetch('/api/user/subscription', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ planId }),
      });
      const data = await res.json();
      if (res.ok && data.subscription) {
        setSubscription(data.subscription);
        alert('Subskrypcja została pomyślnie aktywowana!');
      } else {
        alert(data.message || 'Błąd podczas aktywacji subskrypcji.');
      }
    } catch {
      alert('Błąd połączenia z serwerem.');
    } finally {
      setSubscribingId(null);
    }
  }

  async function handleCancelSubscription() {
    if (!confirm('Czy na pewno chcesz anulować obecną subskrypcję?')) return;
    try {
      const res = await fetch('/api/user/subscription', { method: 'DELETE' });
      if (res.ok) {
        setSubscription(null);
        alert('Subskrypcja została anulowana.');
      }
    } catch {
      alert('Błąd połączenia z serwerem.');
    }
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setPasswordStatus(null);

    if (newPassword !== confirmPassword) {
      setPasswordStatus({
        type: 'error',
        text: 'Nowe hasła nie są identyczne.',
      });
      return;
    }

    if (newPassword.length < 8) {
      setPasswordStatus({
        type: 'error',
        text: 'Nowe hasło musi mieć co najmniej 8 znaków.',
      });
      return;
    }

    setIsChangingPassword(true);
    try {
      const res = await fetch('/api/user/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword, newPassword }),
      });

      const data = await res.json();

      if (!res.ok) {
        setPasswordStatus({
          type: 'error',
          text: data.message || 'Wystąpił błąd podczas zmiany hasła.',
        });
      } else {
        setPasswordStatus({
          type: 'success',
          text: 'Twoje hasło zostało pomyślnie zmienione!',
        });
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
        setTimeout(() => {
          setIsPasswordModalOpen(false);
          setPasswordStatus(null);
        }, 1500);
      }
    } catch {
      setPasswordStatus({
        type: 'error',
        text: 'Błąd połączenia z serwerem.',
      });
    } finally {
      setIsChangingPassword(false);
    }
  }

  if (isLoading) {
    return (
      <div className="py-20 text-center text-sm text-zinc-500">
        Ładowanie danych konta...
      </div>
    );
  }

  return (
    <div className="space-y-10">
      {/* 1. INFORMACJE O KONCIE */}
      <div className="max-w-2xl rounded-2xl border border-zinc-200 bg-white p-6 sm:p-8 shadow-sm dark:border-zinc-800 dark:bg-zinc-900 space-y-6">
        <div className="pb-4 border-b border-zinc-100 dark:border-zinc-800">
          <h2 className="text-lg font-bold text-zinc-900 dark:text-zinc-50">
            Informacje o koncie
          </h2>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
            Dane identyfikacyjne powiązane z Twoim profilem.
          </p>
        </div>

        <div className="space-y-4 text-sm divide-y divide-zinc-100 dark:divide-zinc-800">
          <div className="pt-2 flex justify-between items-center">
            <span className="text-zinc-500 dark:text-zinc-400">Imię i nazwisko</span>
            <span className="font-semibold text-zinc-900 dark:text-zinc-100">
              {profile?.name || 'Nie podano'}
            </span>
          </div>

          <div className="pt-4 flex justify-between items-center">
            <span className="text-zinc-500 dark:text-zinc-400">Adres e-mail</span>
            <span className="font-semibold text-zinc-900 dark:text-zinc-100">
              {profile?.email}
            </span>
          </div>

          <div className="pt-4 flex justify-between items-center">
            <span className="text-zinc-500 dark:text-zinc-400">Status konta</span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              {profile?.emailVerified ? 'Zweryfikowane' : 'Niezweryfikowane'}
            </span>
          </div>

          <div className="pt-4 flex justify-between items-center">
            <span className="text-zinc-500 dark:text-zinc-400">Rola</span>
            <span className="font-medium text-zinc-900 dark:text-zinc-100 capitalize">
              {profile?.isAdmin ? 'Administrator' : 'Użytkownik standardowy'}
            </span>
          </div>

          <div className="pt-4 flex justify-between items-center">
            <span className="text-zinc-500 dark:text-zinc-400">Hasło</span>
            <div className="flex items-center gap-3">
              <span className="text-zinc-400 font-mono text-xs">••••••••</span>
              <button
                onClick={() => {
                  setPasswordStatus(null);
                  setIsPasswordModalOpen(true);
                }}
                className="text-xs font-medium text-blue-600 hover:underline dark:text-blue-400"
              >
                Zmień hasło
              </button>
            </div>
          </div>

          <div className="pt-4 flex justify-between items-center">
            <span className="text-zinc-500 dark:text-zinc-400">Data utworzenia</span>
            <span className="text-zinc-600 dark:text-zinc-400 text-xs">
              {profile?.createdAt
                ? new Date(profile.createdAt).toLocaleDateString('pl-PL', {
                    day: 'numeric',
                    month: 'long',
                    year: 'numeric',
                  })
                : '—'}
            </span>
          </div>
        </div>
      </div>

      {/* 2. SUBSKRYPCJA I PAKIETY */}
      <div className="rounded-2xl border border-zinc-200 bg-white p-6 sm:p-8 shadow-sm dark:border-zinc-800 dark:bg-zinc-900 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-zinc-100 dark:border-zinc-800">
          <div>
            <h2 className="text-xl font-bold text-zinc-900 dark:text-zinc-50">
              Pakiety i Subskrypcje Parkingowe
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
              Wybierz abonament dopasowany do Twoich potrzeb i parkuj bez dodatkowych opłat.
            </p>
          </div>

          {subscription ? (
            <div className="flex items-center gap-3">
              <div className="text-right">
                <span className="inline-flex items-center rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                  ● Subskrypcja aktywna
                </span>
                <p className="text-[11px] text-zinc-400 mt-0.5">
                  Ważna do: {new Date(subscription.endsAt).toLocaleDateString('pl-PL')}
                </p>
              </div>
              <button
                onClick={handleCancelSubscription}
                className="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 dark:border-red-900/50 dark:text-red-400 transition"
              >
                Anuluj
              </button>
            </div>
          ) : (
            <span className="inline-flex items-center rounded-full bg-zinc-100 dark:bg-zinc-800 px-3 py-1 text-xs font-medium text-zinc-600 dark:text-zinc-400">
              Brak aktywnego abonamentu
            </span>
          )}
        </div>

        {/* KARTY PLANÓW */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-2">
          {plans.map((plan) => (
            <div
              key={plan.id}
              className={`relative flex flex-col justify-between rounded-2xl p-6 border transition-all ${
                plan.popular
                  ? 'border-blue-500 bg-blue-50/20 shadow-md dark:border-blue-600 dark:bg-blue-950/20'
                  : 'border-zinc-200 bg-white hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900'
              }`}
            >
              {plan.popular && (
                <span className="absolute -top-3 right-6 rounded-full bg-blue-600 px-3 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white shadow-sm">
                  Najpopularniejszy
                </span>
              )}

              <div>
                <h3 className="text-lg font-bold text-zinc-900 dark:text-zinc-100">{plan.name}</h3>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1 min-h-[32px]">
                  {plan.description}
                </p>

                <div className="mt-5 mb-6 flex items-baseline gap-1">
                  <span className="text-3xl font-extrabold tracking-tight text-zinc-900 dark:text-zinc-50">
                    {plan.pricePln} zł
                  </span>
                  <span className="text-xs text-zinc-500">
                    / {plan.durationDays === 365 ? 'rok' : 'miesiąc'}
                  </span>
                </div>

                <ul className="space-y-2.5 text-xs text-zinc-600 dark:text-zinc-300">
                  {plan.features.map((feature, i) => (
                    <li key={i} className="flex items-center gap-2">
                      <span className="text-blue-600 font-bold">✓</span>
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-8 pt-4 border-t border-zinc-100 dark:border-zinc-800">
                <button
                  onClick={() => handleSubscribe(plan.id)}
                  disabled={subscribingId === plan.id}
                  className={`w-full rounded-xl py-2.5 text-xs font-semibold shadow-sm transition ${
                    plan.popular
                      ? 'bg-blue-600 text-white hover:bg-blue-700'
                      : 'bg-zinc-900 text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200'
                  } disabled:opacity-50`}
                >
                  {subscribingId === plan.id ? 'Aktywowanie...' : 'Wybierz ten plan'}
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* MODAL (WYSKAKUJĄCE OKIENKO) ZMIANY HASŁA */}
      {isPasswordModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-6 sm:p-8 shadow-2xl dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex items-center justify-between pb-4 border-b border-zinc-100 dark:border-zinc-800">
              <h3 className="text-lg font-bold text-zinc-900 dark:text-zinc-50">
                Zmień hasło
              </h3>
              <button
                onClick={() => setIsPasswordModalOpen(false)}
                className="text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 text-lg p-1"
              >
                ✕
              </button>
            </div>

            {passwordStatus && (
              <div
                className={`mt-4 rounded-xl p-3 text-xs font-medium border ${
                  passwordStatus.type === 'success'
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-900'
                    : 'bg-red-50 text-red-800 border-red-200 dark:bg-red-950/40 dark:text-red-300 dark:border-red-900'
                }`}
              >
                {passwordStatus.text}
              </div>
            )}

            <form onSubmit={handleChangePassword} className="space-y-4 mt-5">
              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                  Aktualne hasło
                </label>
                <input
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-lg border border-zinc-300 px-3.5 py-2 text-sm text-zinc-900 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-50"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                  Nowe hasło
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="min. 8 znaków"
                  className="w-full rounded-lg border border-zinc-300 px-3.5 py-2 text-sm text-zinc-900 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-50"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                  Powtórz nowe hasło
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="min. 8 znaków"
                  className="w-full rounded-lg border border-zinc-300 px-3.5 py-2 text-sm text-zinc-900 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-50"
                />
              </div>

              <div className="pt-3 flex gap-3">
                <button
                  type="button"
                  onClick={() => setIsPasswordModalOpen(false)}
                  className="w-1/2 rounded-lg border border-zinc-300 px-4 py-2.5 text-sm font-semibold text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800 transition"
                >
                  Anuluj
                </button>
                <button
                  type="submit"
                  disabled={isChangingPassword}
                  className="w-1/2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 disabled:opacity-50 transition"
                >
                  {isChangingPassword ? 'Zapisywanie...' : 'Zapisz hasło'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
