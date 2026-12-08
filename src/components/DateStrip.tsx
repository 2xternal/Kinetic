import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, CalendarDays } from 'lucide-react';
import { addDays, formatDay, fromKey, startOfWeek, todayKey, toKey } from '../lib/dates';
import { useStore } from '../store/useStore';
import { Sheet } from './ui';

// Accessible names start with the visible text (WCAG 2.5.3 Label in Name), then add the full date.
const longDate = (d: Date) => d.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

export function DateStrip() {
  const date = useStore((s) => s.selectedDate);
  const setDate = useStore((s) => s.setDate);
  const entries = useStore((s) => s.entries);
  const workouts = useStore((s) => s.workouts);
  const [cal, setCal] = useState(false);
  const today = todayKey();
  const week = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(startOfWeek(date), i)), [date]);
  const has = useMemo(() => new Set([...entries.map((e) => e.date), ...workouts.map((w) => w.date)]), [entries, workouts]);
  return (
    <div className="card datestrip-card">
      <div className="datestrip-head">
        <button className="btn ghost sm" style={{ paddingLeft: 4 }} onClick={() => setCal(true)}
          aria-label={`${formatDay(date)}${date !== today ? ` · ${fromKey(date).getFullYear()}` : ''}, open calendar`}>
          <CalendarDays size={16} /> {formatDay(date)}{date !== today && <span className="faint" style={{ fontWeight: 500 }}> · {fromKey(date).getFullYear()}</span>}
        </button>
        {date !== today && <button className="btn ghost sm" onClick={() => setDate(today)}>Today</button>}
      </div>
      <div className="datestrip">
        <button className="icon-btn" style={{ width: 32, height: 32 }} aria-label="Previous week" onClick={() => setDate(addDays(date, -7))}><ChevronLeft size={18} /></button>
        {week.map((k) => {
          const d = fromKey(k);
          return (
            <button key={k} className={`d${k === today ? ' today' : ''}${has.has(k) ? ' has' : ''}`} aria-current={k === date ? 'date' : undefined}
              disabled={k > today} onClick={() => setDate(k)} aria-label={`${d.toLocaleDateString(undefined, { weekday: 'narrow' })} ${d.getDate()}, ${longDate(d)}`}>
              <small>{d.toLocaleDateString(undefined, { weekday: 'narrow' })}</small>{' '}
              <b>{d.getDate()}</b>
            </button>
          );
        })}
        <button className="icon-btn" style={{ width: 32, height: 32 }} aria-label="Next week" disabled={addDays(startOfWeek(date), 7) > today}
          onClick={() => { const n = addDays(date, 7); setDate(n > today ? today : n); }}><ChevronRight size={18} /></button>
      </div>
      {cal && (
        <Sheet title="Choose a day" onClose={() => setCal(false)}>
          <MonthCalendar value={date} onPick={(k) => { setDate(k); setCal(false); }} marks={has} />
        </Sheet>
      )}
    </div>
  );
}

export function MonthCalendar({ value, onPick, marks, tone, maxDate = todayKey() }: {
  value: string; onPick(k: string): void; marks?: Set<string>; tone?: (k: string) => string | undefined; maxDate?: string;
}) {
  const [month, setMonth] = useState(() => { const d = fromKey(value); return new Date(d.getFullYear(), d.getMonth(), 1); });
  const first = (month.getDay() + 6) % 7;
  const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const cells: (string | null)[] = [...Array(first).fill(null), ...Array.from({ length: days }, (_, i) => toKey(new Date(month.getFullYear(), month.getMonth(), i + 1)))];
  const shift = (n: number) => setMonth(new Date(month.getFullYear(), month.getMonth() + n, 1));
  const next = new Date(month.getFullYear(), month.getMonth() + 1, 1);
  return (
    <div>
      <div className="row between" style={{ marginBottom: 10 }}>
        <button className="icon-btn" onClick={() => shift(-1)} aria-label="Previous month"><ChevronLeft size={20} /></button>
        <b>{month.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</b>
        <button className="icon-btn" onClick={() => shift(1)} aria-label="Next month" disabled={toKey(next) > maxDate}><ChevronRight size={20} /></button>
      </div>
      <div className="cal">
        {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => <div key={i} className="h">{d}</div>)}
        {cells.map((k, i) =>
          k ? (
            <button key={k} className={k === value ? 'sel' : undefined} disabled={k > maxDate} onClick={() => onPick(k)}
              style={tone?.(k) ? { background: tone(k), color: '#fff' } : undefined} aria-label={`${fromKey(k).getDate()}, ${longDate(fromKey(k))}`}>
              {fromKey(k).getDate()}
              {marks?.has(k) && !tone && <i style={{ position: 'absolute', bottom: 5, width: 4, height: 4, borderRadius: 2, background: 'var(--accent)' }} />}
            </button>
          ) : <div key={`x${i}`} />,
        )}
      </div>
    </div>
  );
}
