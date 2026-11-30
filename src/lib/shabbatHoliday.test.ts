import { describe, it, expect } from 'vitest';
import {
  partitionShabbatHolidays,
  mergedShabbatHolidayTitle,
  holidayBaseName,
} from './shabbatHoliday';
import { defaultSeudotTypes, SHABBAT_SEUDOT } from '@/types';

const isSat = (s: string) => new Date(`${s}T12:00:00`).getDay() === 6;

// Chanukah 5787: first candle Fri 2026-12-04, Shabbat Vayeshev 2026-12-05.
const chanukah = [
  { dateStr: '2026-12-04', title: 'חנוכה: א׳ נר' },
  { dateStr: '2026-12-05', title: 'חנוכה: ב׳ נרות' },
  { dateStr: '2026-12-06', title: 'חנוכה: ג׳ נרות' },
];

describe('partitionShabbatHolidays', () => {
  it('folds a holiday on Shabbat (and its Friday-evening candle) into that Shabbat', () => {
    const { standalone, onShabbat } = partitionShabbatHolidays(chanukah, isSat);
    expect(onShabbat.get('2026-12-05')).toBe('חנוכה');
    expect(standalone.map(h => h.dateStr)).toEqual(['2026-12-06']);
  });

  it('keeps holidays on weekdays standalone', () => {
    const { standalone, onShabbat } = partitionShabbatHolidays(
      [{ dateStr: '2026-12-08', title: 'חנוכה: ה׳ נרות' }], isSat);
    expect(onShabbat.size).toBe(0);
    expect(standalone).toHaveLength(1);
  });

  it('does not pull a non-candle Friday holiday into Shabbat', () => {
    // A Yom Tov on Friday is its own (rest) day, not the same day as Shabbat.
    const { standalone, onShabbat } = partitionShabbatHolidays(
      [{ dateStr: '2027-10-15', title: 'סוכות א׳' }], isSat);
    expect(new Date('2027-10-15T12:00:00').getDay()).toBe(5);
    expect(onShabbat.size).toBe(0);
    expect(standalone).toHaveLength(1);
  });

  it('merges a Yom Tov that falls on Shabbat', () => {
    const { onShabbat } = partitionShabbatHolidays(
      [{ dateStr: '2027-10-16', title: 'סוכות ב׳' }], isSat);
    expect(onShabbat.get('2027-10-16')).toBe('סוכות ב׳');
  });

  it('leaves past Shabbat-holidays untouched (their data lives under holiday- ids)', () => {
    // Shemini Atzeret 2026-10-03 was a Saturday with real bookings/registrations.
    const { standalone, onShabbat } = partitionShabbatHolidays(
      [{ dateStr: '2026-10-03', title: 'שמיני עצרת' }], isSat);
    expect(onShabbat.size).toBe(0);
    expect(standalone).toHaveLength(1);
  });

  it('joins distinct holidays on the same Shabbat once each', () => {
    const { onShabbat } = partitionShabbatHolidays([
      { dateStr: '2026-12-05', title: 'חנוכה: ב׳ נרות' },
      { dateStr: '2026-12-05', title: 'ראש חודש טבת' },
      { dateStr: '2026-12-05', title: 'חנוכה: ב׳ נרות' },
    ], isSat);
    expect(onShabbat.get('2026-12-05')).toBe('חנוכה · ראש חודש טבת');
  });
});

describe('merged Shabbat-holiday event', () => {
  it('is titled "שבת פרשת X - holiday"', () => {
    expect(mergedShabbatHolidayTitle('וישב', 'חנוכה')).toBe('שבת פרשת וישב - חנוכה');
    expect(mergedShabbatHolidayTitle('', 'סוכות ב׳')).toBe('שבת - סוכות ב׳');
  });

  it('gets the three Shabbat seudot (Shabbat is stronger)', () => {
    expect(defaultSeudotTypes('shabbat')).toEqual(SHABBAT_SEUDOT);
    expect(SHABBAT_SEUDOT).toHaveLength(3);
  });

  it('strips the candle suffix from the holiday name', () => {
    expect(holidayBaseName('חנוכה: ח׳ נרות')).toBe('חנוכה');
    expect(holidayBaseName('שמיני עצרת')).toBe('שמיני עצרת');
  });
});
