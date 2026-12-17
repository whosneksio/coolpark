export const DAILY_PARKING_PRICE_CENTS = 2500;
export const DAILY_PARKING_PRICE_PLN = 25;

export const PAYMENT_METHODS = ['blik', 'card', 'transfer'] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod | 'subscription', string> = {
  blik: 'BLIK',
  card: 'Karta płatnicza',
  transfer: 'Przelew online',
  subscription: 'Abonament CoolPark',
};

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Validates that a `YYYY-MM-DD` string represents a real calendar date. */
export function isValidIsoDate(dateStr: string): boolean {
  if (!DATE_RE.test(dateStr)) return false;
  const [year, month, day] = dateStr.split('-').map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  );
}

/** Counts inclusive calendar days between two `YYYY-MM-DD` dates. */
export function countReservationDays(startDate: string, endDate: string): number {
  const startMs = Date.parse(`${startDate}T00:00:00.000Z`);
  const endMs = Date.parse(`${endDate}T00:00:00.000Z`);
  if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs < startMs) return 0;
  return Math.round((endMs - startMs) / 86_400_000) + 1;
}

/** Converts inclusive `YYYY-MM-DD` dates into UTC full-day ISO bounds. */
export function dayRangeToIsoBounds(
  startDate: string,
  endDate: string,
): { startsAt: string; endsAt: string } {
  return {
    startsAt: `${startDate}T00:00:00.000Z`,
    endsAt: `${endDate}T23:59:59.999Z`,
  };
}

/** Formats an amount in cents as Polish currency (`25 zł` or `25,50 zł`). */
export function formatPlnFromCents(amountCents: number): string {
  if (amountCents % 100 === 0) {
    return `${amountCents / 100} zł`;
  }
  return `${(amountCents / 100).toFixed(2).replace('.', ',')} zł`;
}

/** Formats a UTC-day reservation range as day-only Polish text. */
export function formatDayRangePl(startsAt: string, endsAt: string): string {
  const fmt = new Intl.DateTimeFormat('pl-PL', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: 'UTC',
  });
  const startLabel = fmt.format(new Date(startsAt));
  const endLabel = fmt.format(new Date(endsAt));
  return startLabel === endLabel ? startLabel : `${startLabel} – ${endLabel}`;
}
