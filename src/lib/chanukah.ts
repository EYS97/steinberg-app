import { HDate, months } from '@hebcal/core';
import type { Booking, SeudahRegistration } from '@/types';
import { defaultSeudahId } from '@/types';
import { isApprovedReg, isPendingReg } from './familyLimit';

// ── Chanukah nights (home-page "who's coming each night" table) ──────────
// The 8 nights are computed straight from the Hebrew calendar (25 Kislev
// onward), NOT from the event list: after the Shabbat+holiday merge the
// Saturday-night candle has no event of its own. Each night is then mapped
// to the event that holds that evening's arrivals:
//   • weekday evening  → the Chanukah event dated that evening
//                        (`holiday-YYYY-MM-DD`, seudah "הדלקת נרות")
//   • Friday evening   → that Shabbat (`shabbat-<Sat>`, seudah "סעודת ערב שבת")
//   • Saturday evening → after Shabbat: whoever stays from that Shabbat
//                        (room bookings), no registration of its own.
// Room bookings on the mapped event count too — sleeping guests are there.

export type ChanukahNightKind = 'weekday' | 'erevShabbat' | 'motzaeiShabbat';

export interface ChanukahParty {
  key: string;
  name: string;
  people: number;
  /** Registration still waiting for admin approval. */
  pending?: boolean;
  sleeping?: boolean;
  external?: boolean;
}

export interface ChanukahNight {
  night: number;          // 1..8
  candles: number;        // = night
  eve: Date;              // civil date the candles are lit (local noon)
  eveStr: string;         // YYYY-MM-DD
  kind: ChanukahNightKind;
  eventId: string;
  /** Seudah registrations count for this night (none after Shabbat). */
  seudahId: string | null;
  parties: ChanukahParty[];
  totalPeople: number;
  isTonight: boolean;
  isPast: boolean;
}

export interface ChanukahSchedule {
  hebrewYear: number;
  nights: ChanukahNight[];
}

/** Show the card from this many days before the first candle. */
export const CHANUKAH_LEAD_DAYS = 7;

const DAY = 86_400_000;
const ymd = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const noon = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12, 0, 0, 0);
const addDays = (d: Date, n: number) => { const r = new Date(d); r.setDate(r.getDate() + n); return r; };

/** Evening of the first candle (24 Kislev) for a Hebrew year. */
export function firstCandleEve(hebrewYear: number): Date {
  return noon(new HDate(24, months.KISLEV, hebrewYear).greg());
}

/**
 * The Chanukah whose card should be visible at `now`: from LEAD_DAYS before
 * the first candle through the 8th day (the day after the last candle).
 * Returns the Hebrew year, or null outside that window.
 */
export function visibleChanukahYear(now: Date, leadDays = CHANUKAH_LEAD_DAYS): number | null {
  const today = noon(now).getTime();
  const hy = new HDate(now).getFullYear();
  for (const y of [hy, hy + 1]) {
    const first = firstCandleEve(y).getTime();
    const lastDay = addDays(firstCandleEve(y), 8).getTime(); // 8th day of Chanukah
    if (today >= first - leadDays * DAY && today <= lastDay) return y;
  }
  return null;
}

function kindOf(eve: Date): ChanukahNightKind {
  const dow = eve.getDay();
  return dow === 5 ? 'erevShabbat' : dow === 6 ? 'motzaeiShabbat' : 'weekday';
}

export function buildChanukahSchedule(params: {
  hebrewYear: number;
  now: Date;
  registrations: SeudahRegistration[];
  bookings: Booking[];
}): ChanukahSchedule {
  const { hebrewYear, now, registrations, bookings } = params;
  const first = firstCandleEve(hebrewYear);
  const todayStr = ymd(now);

  const nights: ChanukahNight[] = [];
  for (let i = 0; i < 8; i++) {
    const eve = addDays(first, i);
    const eveStr = ymd(eve);
    const kind = kindOf(eve);
    const eventId =
      kind === 'erevShabbat' ? `shabbat-${ymd(addDays(eve, 1))}`
      : kind === 'motzaeiShabbat' ? `shabbat-${eveStr}`
      : `holiday-${eveStr}`;
    const seudahId =
      kind === 'erevShabbat' ? defaultSeudahId(eventId, 'סעודת ערב שבת')
      : kind === 'weekday' ? defaultSeudahId(eventId, 'הדלקת נרות')
      : null;

    // One party per family: a family that registered AND booked a room counts once.
    const byKey = new Map<string, ChanukahParty>();
    if (seudahId) {
      for (const r of registrations) {
        if (r.seudahId !== seudahId) continue;
        const pending = isPendingReg(r);
        if (!pending && !isApprovedReg(r)) continue; // rejected / cancelled
        byKey.set(r.familyId, {
          key: r.familyId,
          name: r.familyName,
          people: r.diners || (r.adults || 0) + (r.kids || 0),
          ...(pending ? { pending: true } : {}),
        });
      }
    }
    for (const b of bookings) {
      if (b.eventId !== eventId) continue;
      const key = b.isExternalGuest ? `ext:${b.id}` : b.familyId;
      const people = (b.adults || 0) + (b.kids || 0);
      const prev = byKey.get(key);
      if (prev) {
        // Several rooms → sum their people; a registration + room → the larger count.
        prev.people = prev.sleeping ? prev.people + people : Math.max(prev.people, people);
        prev.sleeping = true;
      } else {
        byKey.set(key, { key, name: b.familyName, people, sleeping: true, ...(b.isExternalGuest ? { external: true } : {}) });
      }
    }

    const parties = [...byKey.values()].sort((a, b) => a.name.localeCompare(b.name, 'he'));
    nights.push({
      night: i + 1,
      candles: i + 1,
      eve,
      eveStr,
      kind,
      eventId,
      seudahId,
      parties,
      totalPeople: parties.reduce((s, p) => s + (p.pending ? 0 : p.people), 0),
      isTonight: eveStr === todayStr,
      isPast: eveStr < todayStr,
    });
  }
  return { hebrewYear, nights };
}
