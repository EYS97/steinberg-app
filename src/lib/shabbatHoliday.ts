// ── Shabbat + holiday on the same day ────────────────────────────────────
// When a holiday falls on Shabbat (Shabbat Chanukah, Yom Tov on Shabbat…) the
// day is ONE event for meals and bookings: a Shabbat (Shabbat is "stronger"),
// so it gets the three Shabbat seudot, titled "שבת פרשת X - <holiday>".
//
// Hebcal dates Chanukah items by the evening the candle is lit, so
// "חנוכה: א׳ נר" on a Friday is the eve of a Chanukah day that IS Shabbat —
// it belongs to that Shabbat too (otherwise it shows up as a separate
// "upcoming holiday" with its own meals on Friday night).
//
// Before this rule existed the holiday event simply replaced the Shabbat on
// that date (id `holiday-YYYY-MM-DD`, holiday seudot). Real bookings and
// registrations from those past days are stored under the holiday id, so the
// merge only applies from MERGE_FROM onward — history keeps its old shape.

/** First civil date (YYYY-MM-DD) the merge applies to. */
export const SHABBAT_HOLIDAY_MERGE_FROM = '2026-11-29';

export interface GeneratedDay {
  dateStr: string;
  title: string;
}

/** "חנוכה: א׳ נר" → "חנוכה" — the holiday's name without the per-candle suffix. */
export function holidayBaseName(title: string): string {
  return title.split(':')[0].trim();
}

/** Hebcal items dated by their candle-lighting EVENING (the day begins that night). */
function isEveningItem(title: string): boolean {
  return /נר(ות)?\s*$/.test(title.trim());
}

function nextDateStr(dateStr: string): string {
  const d = new Date(`${dateStr}T12:00:00`);
  d.setDate(d.getDate() + 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Title for a Shabbat that coincides with a holiday. */
export function mergedShabbatHolidayTitle(parasha: string, holidayTitle: string): string {
  return parasha ? `שבת פרשת ${parasha} - ${holidayTitle}` : `שבת - ${holidayTitle}`;
}

/**
 * Split Hebcal holidays into those that stay standalone events and those
 * absorbed into a Shabbat. Returns the holiday name per absorbed Saturday
 * (distinct holidays on one Shabbat are joined with " · ").
 */
export function partitionShabbatHolidays(
  holidays: GeneratedDay[],
  isSaturday: (dateStr: string) => boolean,
  mergeFrom: string = SHABBAT_HOLIDAY_MERGE_FROM
): { standalone: GeneratedDay[]; onShabbat: Map<string, string> } {
  const standalone: GeneratedDay[] = [];
  const onShabbat = new Map<string, string>();
  for (const h of holidays) {
    let shabbat: string | null = null;
    if (isSaturday(h.dateStr)) shabbat = h.dateStr;
    else if (isEveningItem(h.title) && isSaturday(nextDateStr(h.dateStr))) shabbat = nextDateStr(h.dateStr);

    if (shabbat && shabbat >= mergeFrom) {
      const name = holidayBaseName(h.title);
      const prev = onShabbat.get(shabbat);
      if (!prev) onShabbat.set(shabbat, name);
      else if (!prev.split(' · ').includes(name)) onShabbat.set(shabbat, `${prev} · ${name}`);
    } else {
      standalone.push(h);
    }
  }
  return { standalone, onShabbat };
}
