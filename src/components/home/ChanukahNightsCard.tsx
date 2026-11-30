import { gematriya } from '@hebcal/core';
import { Lock } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { formatHebrewDateShort } from '@/lib/dates';
import { initials, avatarColor, cn } from '@/lib/utils';
import type { ChanukahNight, ChanukahSchedule } from '@/lib/chanukah';

// ── Home: "Chanukah nights" — who is coming each evening ─────────────────
// One row per night (candle count, date, arriving families + headcount).
// Tonight is highlighted, past nights fade, upcoming nights get a
// "we're coming" button that opens that night's registration.

const WEEKDAY = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];

function Menorah({ lit }: { lit: number }) {
  // 8 candles + shamash; candles are lit right-to-left as in the menorah.
  return (
    <div className="flex items-end gap-[3px] h-5" dir="rtl" aria-label={`${lit} נרות`}>
      {Array.from({ length: 9 }, (_, i) => {
        const shamash = i === 4;
        const idx = i < 4 ? i : i - 1; // candle index 0..7, skipping shamash slot
        const on = shamash || idx < lit;
        return (
          <span key={i} className={cn('flex flex-col items-center', shamash && '-translate-y-1')}>
            <span className={cn('block w-[5px] h-[6px] rounded-full', on ? 'bg-amber-400 shadow-[0_0_6px_rgba(251,191,36,0.9)]' : 'bg-transparent')} />
            <span className={cn('block w-[4px] rounded-sm', shamash ? 'h-3' : 'h-2.5', on ? 'bg-accent' : 'bg-border')} />
          </span>
        );
      })}
    </div>
  );
}

const familiesLabel = (n: number) => (n === 1 ? 'משפחה אחת' : `${n} משפחות`);

function nightLabel(n: ChanukahNight): { title: string; sub: string } {
  const day = WEEKDAY[n.eve.getDay()];
  const greg = `${n.eve.getDate()}.${n.eve.getMonth() + 1}`;
  const title = `נר ${gematriya(n.night)}`;
  const when =
    n.kind === 'erevShabbat' ? 'ליל שבת'
    : n.kind === 'motzaeiShabbat' ? 'מוצאי שבת'
    : `ליל ${day}`;
  // The night belongs to the next Hebrew day (it begins at sunset).
  const next = new Date(n.eve); next.setDate(next.getDate() + 1);
  return { title, sub: `${when} · ${greg} · אור ל${formatHebrewDateShort(next)}` };
}

export function ChanukahNightsCard({
  schedule,
  isEventOpen,
  hasEvent,
  onJoin,
}: {
  schedule: ChanukahSchedule;
  /** False when registration for the event is closed (admins still manage via Seudot). */
  isEventOpen: (eventId: string) => boolean;
  /** The event exists in the event list (Hebcal can be offline). */
  hasEvent: (eventId: string) => boolean;
  onJoin: (night: ChanukahNight) => void;
}) {
  const remaining = schedule.nights.filter(n => !n.isPast);
  return (
    <Card padding="none" className="overflow-hidden">
      <div className="px-4 sm:px-5 py-3 border-b border-border bg-gradient-to-l from-amber-50/80 to-transparent dark:from-amber-900/10 flex items-center justify-between gap-2">
        <div>
          <h2 className="text-base sm:text-lg font-bold text-primary flex items-center gap-2">
            <span aria-hidden="true">🕎</span> לילות חנוכה — מי מגיע?
          </h2>
          <p className="text-xs text-text-muted mt-0.5">
            {remaining.length === 8 ? 'כל שמונת הלילות' : `נותרו ${remaining.length} לילות`} · משפחות שנרשמו להדלקה, לסעודת ליל שבת או לינה
          </p>
        </div>
      </div>

      <ul className="divide-y divide-border">
        {schedule.nights.map(n => {
          const { title, sub } = nightLabel(n);
          const open = isEventOpen(n.eventId);
          const canJoin = !n.isPast && n.kind !== 'motzaeiShabbat' && hasEvent(n.eventId);
          return (
            <li
              key={n.night}
              className={cn(
                'px-4 sm:px-5 py-3 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4',
                n.isTonight && 'bg-amber-50/70 dark:bg-amber-900/15',
                n.isPast && 'opacity-50'
              )}
            >
              {/* Night */}
              <div className="flex items-center gap-3 sm:w-60 shrink-0">
                <Menorah lit={n.candles} />
                <div className="min-w-0">
                  <p className="font-bold text-primary text-sm flex items-center gap-1.5">
                    {title}
                    {n.isTonight && (
                      <span className="text-[10px] font-bold bg-amber-400 text-white rounded-full px-1.5 py-0.5">הערב</span>
                    )}
                  </p>
                  <p className="text-[11px] text-text-muted leading-snug">{sub}</p>
                </div>
              </div>

              {/* Families */}
              <div className="flex-1 min-w-0 flex flex-wrap items-center gap-1.5">
                {n.parties.length === 0 ? (
                  <span className="text-xs text-text-muted">
                    {n.isPast ? 'לא נרשמו משפחות' : n.kind === 'motzaeiShabbat' ? 'מי שנשאר מהשבת יופיע כאן' : 'עדיין אף אחד — היו הראשונים 🙋'}
                  </span>
                ) : (
                  n.parties.map(p => (
                    <span
                      key={p.key}
                      className={cn(
                        'inline-flex items-center gap-1.5 rounded-full border border-border bg-surface pe-2.5 ps-0.5 py-0.5 text-xs whitespace-nowrap max-w-full',
                        p.pending && 'border-dashed opacity-75'
                      )}
                      title={p.pending ? 'ממתין לאישור' : p.sleeping ? 'לנים בבית' : undefined}
                    >
                      <span
                        className="w-5 h-5 rounded-full text-[9px] font-bold text-white flex items-center justify-center shrink-0"
                        style={{ background: avatarColor(p.name) }}
                        aria-hidden="true"
                      >
                        {initials(p.name)}
                      </span>
                      <span className="font-semibold text-text-base">{p.external ? '' : 'משפ׳ '}{p.name}</span>
                      <span className="text-text-muted">({p.people}){p.sleeping ? ' 🛏' : ''}{p.pending ? ' ⏳' : ''}</span>
                    </span>
                  ))
                )}
              </div>

              {/* Headcount + action */}
              <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                <span className="text-xs text-text-muted whitespace-nowrap">
                  <span className="font-bold text-primary text-sm">{n.totalPeople}</span> אנשים · {familiesLabel(n.parties.filter(p => !p.pending).length)}
                </span>
                {canJoin && (open ? (
                  <Button variant="outline" size="sm" onClick={() => onJoin(n)}>
                    🙋 אנחנו מגיעים
                  </Button>
                ) : (
                  <span className="text-xs font-semibold text-error flex items-center gap-1"><Lock size={12} /> סגור</span>
                ))}
              </div>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
