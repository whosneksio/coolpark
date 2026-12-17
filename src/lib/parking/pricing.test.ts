import { describe, expect, test } from 'bun:test';
import {
  countReservationDays,
  dayRangeToIsoBounds,
  formatPlnFromCents,
  isValidIsoDate,
} from './pricing';

describe('parking pricing and day helpers', () => {
  test('validates calendar dates strictly', () => {
    expect(isValidIsoDate('2026-12-13')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('2026-12-13T10:00')).toBe(false);
  });

  test('counts inclusive reservation days', () => {
    expect(countReservationDays('2026-12-13', '2026-12-13')).toBe(1);
    expect(countReservationDays('2026-12-13', '2026-12-15')).toBe(3);
    expect(countReservationDays('2026-12-15', '2026-12-13')).toBe(0);
  });

  test('converts day range to full-day UTC bounds', () => {
    expect(dayRangeToIsoBounds('2026-12-13', '2026-12-14')).toEqual({
      startsAt: '2026-12-13T00:00:00.000Z',
      endsAt: '2026-12-14T23:59:59.999Z',
    });
  });

  test('formats PLN amounts cleanly', () => {
    expect(formatPlnFromCents(2500)).toBe('25 zł');
    expect(formatPlnFromCents(0)).toBe('0 zł');
    expect(formatPlnFromCents(2550)).toBe('25,50 zł');
  });
});
