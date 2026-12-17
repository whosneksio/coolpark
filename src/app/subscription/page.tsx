'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

interface SubscriptionPlan {
  id: string;
  name: string;
  pricePln: number;
  durationDays: number;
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

export default function SubscriptionPage() {
  const [subscription, setSubscription] = useState<UserSubscription | null>(null);
  const [plan, setPlan] = useState<SubscriptionPlan | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<'blik' | 'card' | 'transfer'>('blik');
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [justActivated, setJustActivated] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let ignore = false;
    fetch('/api/user/subscription')
      .then((res) => res.json())
      .then((data) => {
        if (ignore) return;
        if (data.subscription) setSubscription(data.subscription);
        if (data.plan) setPlan(data.plan);
      })
      .catch(() => {
        if (!ignore) setError('Nie udało się pobrać danych subskrypcji.');
      })
      .finally(() => {
        if (!ignore) setIsLoading(false);
      });

    return () => {
      ignore = true;
    };
  }, []);

  async function handleActivate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);

    try {
      const res = await fetch('/api/user/subscription', { method: 'POST' });
      const data = await res.json();
      if (res.ok && data.subscription) {
        setSubscription(data.subscription);
        setJustActivated(true);
      } else {
        setError(data.message || 'Nie udało się aktywować subskrypcji.');
      }
    } catch {
      setError('Błąd połączenia z serwerem.');
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleCancel() {
    if (!confirm('Czy na pewno chcesz anulować aktywną subskrypcję?')) return;
    setError(null);
    try {
      const res = await fetch('/api/user/subscription', { method: 'DELETE' });
      if (res.ok) {
        setSubscription(null);
        setJustActivated(false);
      } else {
        setError('Nie udało się anulować subskrypcji.');
      }
    } catch {
      setError('Błąd połączenia z serwerem.');
    }
  }

  if (isLoading) {
    return (
      <div className="py-20 text-center text-sm text-zinc-500">
        Ładowanie szczegółów subskrypcji...
      </div>
    );
  }

  return (
    <div className="max-w-3xl space-y-6">
      <Link
        href="/dashboard"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
      >
        ← Wróć do Mojego konta
      </Link>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs font-medium text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
          {error}
        </div>
      )}

      {subscription ? (
        <div className="rounded-2xl border border-emerald-200 bg-white p-6 sm:p-8 shadow-sm dark:border-emerald-900/60 dark:bg-zinc-900 space-y-6">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400 text-xl font-bold">
              ✓
            </div>
            <div>
              <h2 className="text-lg font-bold text-zinc-900 dark:text-zinc-50">
                {justActivated ? 'Subskrypcja została aktywowana!' : 'Masz już aktywną subskrypcję'}
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                {plan?.name || 'Abonament CoolPark'} jest ważny do{' '}
                <strong className="text-zinc-800 dark:text-zinc-200">
                  {new Date(subscription.endsAt).toLocaleDateString('pl-PL')}
                </strong>
                .
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-zinc-100 dark:border-zinc-800">
            <Link
              href="/dashboard"
              className="rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-blue-700 transition"
            >
              Przejdź do Mojego konta
            </Link>
            <button
              onClick={handleCancel}
              className="rounded-xl border border-red-200 px-4 py-2.5 text-xs font-semibold text-red-600 hover:bg-red-50 dark:border-red-900/50 dark:text-red-400 dark:hover:bg-red-950/30 transition"
            >
              Anuluj subskrypcję
            </button>
          </div>
        </div>
      ) : (
        <form
          onSubmit={handleActivate}
          className="rounded-2xl border border-zinc-200 bg-white p-6 sm:p-8 shadow-sm dark:border-zinc-800 dark:bg-zinc-900 space-y-6"
        >
          {/* Podsumowanie planu */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-zinc-100 dark:border-zinc-800">
            <div>
              <span className="inline-flex rounded-full bg-blue-500/10 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                Abonament miesięczny
              </span>
              <h2 className="mt-2 text-xl font-bold text-zinc-900 dark:text-zinc-50">
                {plan?.name || 'Abonament CoolPark'}
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                {plan?.description}
              </p>
            </div>
            <div className="sm:text-right shrink-0">
              <div className="text-3xl font-extrabold text-zinc-900 dark:text-zinc-50">
                {plan?.pricePln ?? 99} zł
              </div>
              <div className="text-xs text-zinc-500">na {plan?.durationDays ?? 30} dni</div>
            </div>
          </div>

          {/* Korzyści */}
          {plan?.features && (
            <div className="space-y-2.5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                Co zawiera subskrypcja
              </h3>
              <ul className="space-y-2 text-sm text-zinc-700 dark:text-zinc-300">
                {plan.features.map((feature, i) => (
                  <li key={i} className="flex items-center gap-2">
                    <span className="text-blue-600 font-bold">✓</span>
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Wybór metody płatności */}
          <div className="space-y-3 pt-2 border-t border-zinc-100 dark:border-zinc-800">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
              Metoda płatności
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {[
                { id: 'blik', label: 'BLIK' },
                { id: 'card', label: 'Karta płatnicza' },
                { id: 'transfer', label: 'Przelew online' },
              ].map((method) => (
                <button
                  key={method.id}
                  type="button"
                  onClick={() => setPaymentMethod(method.id as 'blik' | 'card' | 'transfer')}
                  className={`rounded-xl border px-4 py-3 text-xs font-semibold transition ${
                    paymentMethod === method.id
                      ? 'border-blue-600 bg-blue-50/50 text-blue-700 dark:bg-blue-950/30 dark:text-blue-300'
                      : 'border-zinc-200 text-zinc-700 hover:border-zinc-300 dark:border-zinc-800 dark:text-zinc-300'
                  }`}
                >
                  {method.label}
                </button>
              ))}
            </div>
          </div>

          <div className="pt-4 border-t border-zinc-100 dark:border-zinc-800 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="text-xs text-zinc-500 dark:text-zinc-400">
              Do zapłaty teraz:{' '}
              <strong className="text-sm text-zinc-900 dark:text-zinc-100">
                {plan?.pricePln ?? 99} zł
              </strong>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full sm:w-auto rounded-xl bg-blue-600 px-6 py-3 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 disabled:opacity-50 transition"
            >
              {isSubmitting ? 'Aktywowanie...' : 'Potwierdź i aktywuj subskrypcję'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
