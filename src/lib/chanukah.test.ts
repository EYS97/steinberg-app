import { describe, it, expect } from 'vitest';
import { buildChanukahSchedule, visibleChanukahYear, firstCandleEve } from './chanukah';
import type { Booking, SeudahRegistration } from '@/types';
import { defaultSeudotTypes, CHANUKAH_SEUDOT, isChanukahEvent } from '@/types';
import { limitAppliesToEvent } from './familyLimit';

// Chanukah 5787: first candle Fri 2026-12-04 … 8th candle Fri 2026-12-11.
const HY = 5787;
const reg = (p: Partial<SeudahRegistration>): SeudahRegistration => ({
  id: 'r' + Math.random(), seudahId: '', eventId: '', familyId: 'f', familyName: 'כהן',
  adults: 2, kids: 2, diners: 4, ...p,
});
const booking = (p: Partial<Booking>): Booking =>
  ({ id: 'b' + Math.random(), familyId: 'f', familyName: 'כהן', eventId: '', adults: 2, kids: 1, ...p } as Booking);

describe('Chanukah nights', () => {
  it('first candle of 5787 is Friday 2026-12-04', () => {
    const d = firstCandleEve(HY);
    expect([d.getFullYear(), d.getMonth() + 1, d.getDate(), d.getDay()]).toEqual([2026, 12, 4, 5]);
  });

  it('builds 8 nights mapped to the right events', () => {
    const s = buildChanukahSchedule({ hebrewYear: HY, now: new Date(2026, 11, 7, 18), registrations: [], bookings: [] });
    expect(s.nights).toHaveLength(8);
    expect(s.nights.map(n => n.kind)).toEqual([
      'erevShabbat', 'motzaeiShabbat', 'weekday', 'weekday', 'weekday', 'weekday', 'weekday', 'erevShabbat',
    ]);
    expect(s.nights[0].eventId).toBe('shabbat-2026-12-05');
    expect(s.nights[1].eventId).toBe('shabbat-2026-12-05');
    expect(s.nights[1].seudahId).toBeNull();
    expect(s.nights[2].eventId).toBe('holiday-2026-12-06');
    expect(s.nights[2].seudahId).toBe('holiday-2026-12-06__הדלקת נרות');
    expect(s.nights[7].eventId).toBe('shabbat-2026-12-12');
    expect(s.nights[0].seudahId).toBe('shabbat-2026-12-05__סעודת ערב שבת');
    // now = Dec 7 → night 4 tonight, nights 1-3 past
    expect(s.nights.filter(n => n.isTonight).map(n => n.night)).toEqual([4]);
    expect(s.nights.filter(n => n.isPast).map(n => n.night)).toEqual([1, 2, 3]);
  });

  it('lists arriving families per night with headcounts, once per family', () => {
    const s = buildChanukahSchedule({
      hebrewYear: HY, now: new Date(2026, 11, 1),
      registrations: [
        reg({ seudahId: 'holiday-2026-12-06__הדלקת נרות', familyId: 'a', familyName: 'לוי', diners: 5 }),
        reg({ seudahId: 'holiday-2026-12-06__הדלקת נרות', familyId: 'b', familyName: 'כהן', diners: 3, status: 'pendingAdminApproval' }),
        reg({ seudahId: 'holiday-2026-12-06__הדלקת נרות', familyId: 'c', familyName: 'ישראלי', diners: 9, status: 'rejected' }),
        reg({ seudahId: 'shabbat-2026-12-05__סעודת ערב שבת', familyId: 'a', familyName: 'לוי', diners: 5 }),
      ],
      bookings: [
        booking({ eventId: 'shabbat-2026-12-05', familyId: 'a', familyName: 'לוי', adults: 2, kids: 4 }),
        booking({ eventId: 'shabbat-2026-12-05', familyId: 'd', familyName: 'אברהם', adults: 2, kids: 0 }),
      ],
    });
    const [fri, sat, sun] = s.nights;
    // Friday: לוי registered (5) + booked a room (6) → one party of 6; אברהם sleeping.
    expect(fri.parties.map(p => [p.name, p.people])).toEqual([['אברהם', 2], ['לוי', 6]]);
    expect(fri.totalPeople).toBe(8);
    // Saturday night: only those staying from Shabbat.
    expect(sat.parties.every(p => p.sleeping)).toBe(true);
    // Sunday: approved לוי + pending כהן shown, rejected hidden; pending not counted.
    expect(sun.parties.map(p => [p.name, !!p.pending])).toEqual([['כהן', true], ['לוי', false]]);
    expect(sun.totalPeople).toBe(5);
  });
});

describe('visibleChanukahYear', () => {
  it('shows from a week before the first candle through the 8th day', () => {
    expect(visibleChanukahYear(new Date(2026, 10, 26))).toBeNull();       // Nov 26: 8 days before
    expect(visibleChanukahYear(new Date(2026, 10, 27))).toBe(HY);         // Nov 27: 7 days before
    expect(visibleChanukahYear(new Date(2026, 11, 12, 20))).toBe(HY);     // Dec 12: 8th day
    expect(visibleChanukahYear(new Date(2026, 11, 13))).toBeNull();       // after Chanukah
    expect(visibleChanukahYear(new Date(2026, 6, 1))).toBeNull();         // summer
  });
});

describe('Chanukah registration', () => {
  const ev = { type: 'holiday', title: 'חנוכה: ג׳ נרות' };
  it('a weekday Chanukah night has one "הדלקת נרות" registration', () => {
    expect(isChanukahEvent(ev)).toBe(true);
    expect(defaultSeudotTypes(ev.type, ev.title)).toEqual(CHANUKAH_SEUDOT);
    expect(defaultSeudotTypes('holiday', 'פורים')).toEqual(['ערב חג', 'סעודת חג']);
  });
  it('is not subject to the guest-family limit', () => {
    const date = { toDate: () => new Date(2026, 11, 6, 12) } as never;
    expect(limitAppliesToEvent({ type: 'holiday', title: 'חנוכה: ג׳ נרות', date })).toBe(false);
    expect(limitAppliesToEvent({ type: 'holiday', title: 'פסח א׳', date })).toBe(true);
  });
});
