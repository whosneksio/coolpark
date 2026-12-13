'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { PasswordInput } from '@/components/ui/PasswordInput';
import {
  formatDayRangePl,
  formatPlnFromCents,
  PAYMENT_METHOD_LABELS,
} from '@/lib/parking/pricing';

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

interface UserReservation {
  id: string;
  startsAt: string;
  endsAt: string;
  status: string;
  createdAt: string;
  parkingSpot: {
    id: string;
    label: string;
    parkingMap: {
      id: string;
      name: string;
      location: string;
    };
  };
  vehicle: {
    id: string;
    name: string;
    licensePlate: string;
  };
  payment?: {
    id: string;
    amountCents: number;
    status: string;
    receipt?: {
      method?: string;
      days?: number;
    } | null;
  } | null;
}

interface UserTransaction {
  id: string;
  amountCents: number;
  type: string;
  description: string | null;
  createdAt: string;
  payment?: {
    id: string;
    amountCents: number;
    status: string;
    createdAt: string;
    receipt?: {
      method?: string;
      days?: number;
      pricePerDayCents?: number;
      coveredBySubscription?: boolean;
      paidAt?: string;
    } | null;
    reservation?: {
      id: string;
      startsAt: string;
      endsAt: string;
      status: string;
      parkingSpot: {
        id: string;
        label: string;
        parkingMap: {
          id: string;
          name: string;
          location: string;
        };
      };
      vehicle: {
        id: string;
        name: string;
        licensePlate: string;
      };
    } | null;
  } | null;
}

export default function DashboardPage() {
  const router = useRouter();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [subscription, setSubscription] = useState<UserSubscription | null>(null);
  const [plan, setPlan] = useState<SubscriptionPlan | null>(null);
  const [reservations, setReservations] = useState<UserReservation[]>([]);
  const [transactions, setTransactions] = useState<UserTransaction[]>([]);
  const [selectedReceiptTx, setSelectedReceiptTx] = useState<UserTransaction | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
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

  useEffect(() => {
    let ignore = false;
    Promise.all([
      fetch('/api/auth/me').then((r) => r.json()),
      fetch('/api/user/subscription').then((r) => r.json()),
      fetch('/api/user/reservations').then((r) => r.json()),
      fetch('/api/user/transactions').then((r) => r.json()),
    ])
      .then(([userRes, subRes, resRes, txRes]) => {
        if (ignore) return;
        if (userRes.user) setProfile(userRes.user);
        if (subRes.subscription) setSubscription(subRes.subscription);
        if (subRes.plan) setPlan(subRes.plan);
        if (Array.isArray(resRes.reservations)) setReservations(resRes.reservations);
        if (Array.isArray(txRes.transactions)) setTransactions(txRes.transactions);
      })
      .catch((err) => console.error(err))
      .finally(() => {
        if (!ignore) setIsLoading(false);
      });

    return () => {
      ignore = true;
    };
  }, []);

  async function handleCancelReservation(reservationId: string) {
    if (!confirm('Czy na pewno chcesz anulować tę rezerwację?')) return;
    setCancellingId(reservationId);
    try {
      const res = await fetch(`/api/user/reservations/${reservationId}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        setReservations((prev) =>
          prev.map((r) => (r.id === reservationId ? { ...r, status: 'cancelled' } : r)),
        );
        const txRes = await fetch('/api/user/transactions').then((r) => r.json());
        if (Array.isArray(txRes.transactions)) setTransactions(txRes.transactions);
        router.refresh();
      } else {
        alert('Nie udało się anulować rezerwacji.');
      }
    } catch {
      alert('Błąd połączenia z serwerem.');
    } finally {
      setCancellingId(null);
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

          {profile?.isAdmin && (
            <div className="pt-4 flex justify-between items-center">
              <span className="text-zinc-500 dark:text-zinc-400">Rola</span>
              <span className="font-medium text-zinc-900 dark:text-zinc-100">
                Administrator
              </span>
            </div>
          )}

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

      {/* 2. MOJE REZERWACJE */}
      {!profile?.isAdmin && (
        <div
          id="rezerwacje"
          className="max-w-2xl scroll-mt-24 rounded-2xl border border-zinc-200 bg-white p-6 sm:p-8 shadow-sm dark:border-zinc-800 dark:bg-zinc-900 space-y-6"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-zinc-100 dark:border-zinc-800">
            <div>
              <h2 className="text-lg font-bold text-zinc-900 dark:text-zinc-50">
                Moje rezerwacje ({reservations.filter((r) => r.status === 'confirmed').length})
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                Lista Twoich zarezerwowanych miejsc parkingowych i przypisanych pojazdów.
              </p>
            </div>
            <Link
              href="/"
              className="text-xs font-semibold text-blue-600 hover:underline dark:text-blue-300"
            >
              + Zarezerwuj miejsce →
            </Link>
          </div>

          {reservations.length === 0 ? (
            <div className="rounded-xl border border-dashed border-zinc-200 p-6 text-center text-xs text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
              Nie masz jeszcze żadnych rezerwacji. Wybierz parking w zakładce{' '}
              <Link href="/" className="font-semibold text-blue-600 hover:underline dark:text-blue-300">
                Parkingi
              </Link>
              .
            </div>
          ) : (
            <div className="space-y-3">
              {reservations.map((res) => {
                const isConfirmed = res.status === 'confirmed';
                return (
                  <div
                    key={res.id}
                    className="flex flex-col gap-3 rounded-xl border border-zinc-200 bg-zinc-50/70 p-4 sm:flex-row sm:items-center sm:justify-between dark:border-zinc-800 dark:bg-zinc-800/40"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                          {res.parkingSpot.parkingMap.name}
                        </span>
                        <span className="rounded-md bg-blue-600 px-2 py-0.5 text-[11px] font-bold text-white">
                          Miejsce {res.parkingSpot.label}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            isConfirmed
                              ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400'
                              : 'bg-zinc-200 text-zinc-600 dark:bg-zinc-700 dark:text-zinc-300'
                          }`}
                        >
                          {isConfirmed ? 'Potwierdzona' : 'Anulowana'}
                        </span>
                      </div>

                      <p className="text-xs text-zinc-500 dark:text-zinc-400">
                        {res.parkingSpot.parkingMap.location}
                      </p>

                      <p className="text-xs text-zinc-600 dark:text-zinc-300">
                        Auto: <strong>{res.vehicle.name}</strong> ({res.vehicle.licensePlate})
                      </p>

                      <p className="text-xs text-zinc-500 dark:text-zinc-400">
                        Termin: {formatDayRangePl(res.startsAt, res.endsAt)}
                      </p>

                      {res.payment && (
                        <p className="text-xs text-zinc-500 dark:text-zinc-400">
                          Płatność:{' '}
                          <strong className="text-zinc-700 dark:text-zinc-200">
                            {formatPlnFromCents(res.payment.amountCents)}
                          </strong>
                          {res.payment.receipt?.method &&
                            res.payment.receipt.method in PAYMENT_METHOD_LABELS &&
                            ` • ${
                              PAYMENT_METHOD_LABELS[
                                res.payment.receipt.method as keyof typeof PAYMENT_METHOD_LABELS
                              ]
                            }`}
                          {res.payment.status === 'refunded' ? ' (zwrot)' : ''}
                        </p>
                      )}
                    </div>

                    {isConfirmed && (
                      <button
                        type="button"
                        disabled={cancellingId === res.id}
                        onClick={() => handleCancelReservation(res.id)}
                        className="shrink-0 rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-600 transition hover:bg-red-50 disabled:opacity-50 dark:border-red-900/50 dark:text-red-400 dark:hover:bg-red-950/30"
                      >
                        {cancellingId === res.id ? 'Anulowanie...' : 'Anuluj rezerwację'}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* 3. SUBSKRYPCJA (JEDEN PROSTY PLAN) */}
      {!profile?.isAdmin && (
        <div
          id="subskrypcje"
          className="max-w-2xl scroll-mt-24 rounded-2xl border border-zinc-200 bg-white p-6 sm:p-8 shadow-sm dark:border-zinc-800 dark:bg-zinc-900 space-y-6"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-zinc-100 dark:border-zinc-800">
            <div>
              <h2 className="text-lg font-bold text-zinc-900 dark:text-zinc-50">
                Subskrypcja
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                {plan?.description || 'Jeden prosty abonament na wygodne parkowanie.'}
              </p>
            </div>

            {subscription ? (
              <span className="inline-flex items-center rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                ● Aktywna do {new Date(subscription.endsAt).toLocaleDateString('pl-PL')}
              </span>
            ) : (
              <span className="inline-flex items-center rounded-full bg-zinc-100 dark:bg-zinc-800 px-3 py-1 text-xs font-medium text-zinc-600 dark:text-zinc-400">
                Nieaktywna
              </span>
            )}
          </div>

          {plan && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
              <div className="space-y-3">
                <div className="flex items-baseline gap-1.5">
                  <span className="text-3xl font-extrabold tracking-tight text-zinc-900 dark:text-zinc-50">
                    {plan.pricePln} zł
                  </span>
                  <span className="text-xs text-zinc-500">/ miesiąc</span>
                </div>

                <ul className="space-y-1.5 text-xs text-zinc-600 dark:text-zinc-300">
                  {plan.features.map((feature, i) => (
                    <li key={i} className="flex items-center gap-2">
                      <span className="text-blue-600 font-bold">✓</span>
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="sm:min-w-[180px]">
                {subscription ? (
                  <button
                    onClick={handleCancelSubscription}
                    className="w-full rounded-xl border border-red-200 px-4 py-2.5 text-xs font-semibold text-red-600 hover:bg-red-50 dark:border-red-900/50 dark:text-red-400 dark:hover:bg-red-950/30 transition"
                  >
                    Anuluj subskrypcję
                  </button>
                ) : (
                  <Link
                    href="/subscription"
                    className="inline-flex w-full items-center justify-center rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-blue-700 transition"
                  >
                    Aktywuj subskrypcję
                  </Link>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* 4. HISTORIA PŁATNOŚCI I PARAGONY */}
      {!profile?.isAdmin && (
        <div
          id="platnosci"
          className="max-w-2xl scroll-mt-24 rounded-2xl border border-zinc-200 bg-white p-6 sm:p-8 shadow-sm dark:border-zinc-800 dark:bg-zinc-900 space-y-6"
        >
          <div className="pb-4 border-b border-zinc-100 dark:border-zinc-800">
            <h2 className="text-lg font-bold text-zinc-900 dark:text-zinc-50">
              Historia płatności ({transactions.length})
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
              Zestawienie Twoich opłat za rezerwacje miejsc i subskrypcję wraz z podglądem paragonu.
            </p>
          </div>

          {transactions.length === 0 ? (
            <div className="rounded-xl border border-dashed border-zinc-200 p-6 text-center text-xs text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
              Brak zarejestrowanych płatności na tym koncie.
            </div>
          ) : (
            <div className="space-y-3">
              {transactions.map((tx) => {
                const methodKey = tx.payment?.receipt?.method;
                const methodLabel =
                  methodKey && methodKey in PAYMENT_METHOD_LABELS
                    ? PAYMENT_METHOD_LABELS[
                        methodKey as keyof typeof PAYMENT_METHOD_LABELS
                      ]
                    : tx.type === 'subscription_payment'
                      ? 'Abonament'
                      : null;

                const paymentStatus = tx.payment?.status ?? 'paid';
                const statusBadge =
                  paymentStatus === 'refunded'
                    ? {
                        label: 'Zwrot',
                        cls: 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300',
                      }
                    : paymentStatus === 'cancelled'
                      ? {
                          label: 'Anulowano',
                          cls: 'bg-zinc-200 text-zinc-600 dark:bg-zinc-700 dark:text-zinc-300',
                        }
                      : {
                          label: 'Opłacono',
                          cls: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400',
                        };

                return (
                  <div
                    key={tx.id}
                    className="flex flex-col gap-3 rounded-xl border border-zinc-200 bg-zinc-50/70 p-4 sm:flex-row sm:items-center sm:justify-between dark:border-zinc-800 dark:bg-zinc-800/40"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                          {tx.description || 'Płatność CoolPark'}
                        </span>
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${statusBadge.cls}`}>
                          {statusBadge.label}
                        </span>
                      </div>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">
                        {new Date(tx.createdAt).toLocaleString('pl-PL', {
                          dateStyle: 'short',
                          timeStyle: 'short',
                        })}
                        {methodLabel ? ` • ${methodLabel}` : ''}
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center gap-3">
                      <span className="text-sm font-extrabold text-zinc-900 dark:text-zinc-50">
                        {formatPlnFromCents(tx.amountCents)}
                      </span>
                      {tx.payment && (
                        <button
                          type="button"
                          onClick={() => setSelectedReceiptTx(tx)}
                          className="rounded-lg border border-zinc-300 px-3 py-1.5 text-xs font-semibold text-zinc-700 transition hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
                        >
                          Podgląd paragonu
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* MODAL PODGLĄDU PARAGONU */}
      {selectedReceiptTx && selectedReceiptTx.payment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-6 sm:p-7 shadow-2xl dark:border-zinc-800 dark:bg-zinc-900 space-y-5">
            <div className="flex items-center justify-between border-b border-zinc-100 pb-4 dark:border-zinc-800">
              <div>
                <h3 className="text-lg font-bold text-zinc-900 dark:text-zinc-50">
                  Paragon / Potwierdzenie
                </h3>
                <p className="text-[11px] font-mono text-zinc-400 mt-0.5">
                  ID: {selectedReceiptTx.payment.id.slice(0, 8)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedReceiptTx(null)}
                aria-label="Zamknij paragon"
                className="rounded p-1 text-lg text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3 text-xs divide-y divide-zinc-100 dark:divide-zinc-800">
              {selectedReceiptTx.payment.reservation && (
                <>
                  <div className="pt-1 flex justify-between gap-4">
                    <span className="text-zinc-500">Parking</span>
                    <span className="font-semibold text-right text-zinc-900 dark:text-zinc-100">
                      {selectedReceiptTx.payment.reservation.parkingSpot.parkingMap.name}
                    </span>
                  </div>
                  <div className="pt-3 flex justify-between gap-4">
                    <span className="text-zinc-500">Adres</span>
                    <span className="text-right text-zinc-700 dark:text-zinc-300">
                      {selectedReceiptTx.payment.reservation.parkingSpot.parkingMap.location}
                    </span>
                  </div>
                  <div className="pt-3 flex justify-between gap-4">
                    <span className="text-zinc-500">Miejsce</span>
                    <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                      {selectedReceiptTx.payment.reservation.parkingSpot.label}
                    </span>
                  </div>
                  <div className="pt-3 flex justify-between gap-4">
                    <span className="text-zinc-500">Pojazd</span>
                    <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                      {selectedReceiptTx.payment.reservation.vehicle.name} (
                      {selectedReceiptTx.payment.reservation.vehicle.licensePlate})
                    </span>
                  </div>
                  <div className="pt-3 flex justify-between gap-4">
                    <span className="text-zinc-500">Termin</span>
                    <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                      {formatDayRangePl(
                        selectedReceiptTx.payment.reservation.startsAt,
                        selectedReceiptTx.payment.reservation.endsAt,
                      )}
                    </span>
                  </div>
                </>
              )}

              <div className="pt-3 flex justify-between gap-4">
                <span className="text-zinc-500">Metoda płatności</span>
                <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                  {selectedReceiptTx.payment.receipt?.method &&
                  selectedReceiptTx.payment.receipt.method in PAYMENT_METHOD_LABELS
                    ? PAYMENT_METHOD_LABELS[
                        selectedReceiptTx.payment.receipt.method as keyof typeof PAYMENT_METHOD_LABELS
                      ]
                    : 'Płatność online'}
                </span>
              </div>

              <div className="pt-3 flex justify-between gap-4">
                <span className="text-zinc-500">Data operacji</span>
                <span className="text-zinc-700 dark:text-zinc-300">
                  {new Date(selectedReceiptTx.createdAt).toLocaleString('pl-PL', {
                    dateStyle: 'medium',
                    timeStyle: 'short',
                  })}
                </span>
              </div>

              <div className="pt-3 flex justify-between items-center gap-4">
                <span className="font-semibold text-zinc-700 dark:text-zinc-200">Kwota</span>
                <span className="text-base font-extrabold text-zinc-900 dark:text-zinc-50">
                  {formatPlnFromCents(selectedReceiptTx.amountCents)}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setSelectedReceiptTx(null)}
              className="w-full rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-700"
            >
              Zamknij
            </button>
          </div>
        </div>
      )}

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
                <PasswordInput
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="w-full rounded-lg border border-zinc-300 px-3.5 py-2 pr-10 text-sm text-zinc-900 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-50"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                  Nowe hasło
                </label>
                <PasswordInput
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="min. 8 znaków"
                  className="w-full rounded-lg border border-zinc-300 px-3.5 py-2 pr-10 text-sm text-zinc-900 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-50"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                  Powtórz nowe hasło
                </label>
                <PasswordInput
                  required
                  minLength={8}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="min. 8 znaków"
                  className="w-full rounded-lg border border-zinc-300 px-3.5 py-2 pr-10 text-sm text-zinc-900 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-50"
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
