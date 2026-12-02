// Date helpers. Days are local-calendar strings (YYYY-MM-DD) so a meal logged at
// 23:30 belongs to the day the user experienced, not a UTC day.

export function toKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function fromKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export const todayKey = () => toKey(new Date());

export function addDays(key: string, n: number): string {
  const d = fromKey(key);
  d.setDate(d.getDate() + n);
  return toKey(d);
}

export function rangeKeys(endKey: string, days: number): string[] {
  const out: string[] = [];
  for (let i = days - 1; i >= 0; i--) out.push(addDays(endKey, -i));
  return out;
}

export function keysBetween(startKey: string, endKey: string): string[] {
  const out: string[] = [];
  let k = startKey;
  let guard = 0;
  while (k <= endKey && guard++ < 3700) {
    out.push(k);
    k = addDays(k, 1);
  }
  return out;
}

export function startOfWeek(key: string): string {
  const d = fromKey(key);
  const dow = (d.getDay() + 6) % 7; // Monday = 0
  return addDays(key, -dow);
}

export function formatDay(key: string, today = todayKey()): string {
  if (key === today) return 'Today';
  if (key === addDays(today, -1)) return 'Yesterday';
  if (key === addDays(today, 1)) return 'Tomorrow';
  return FMT_DAY.format(fromKey(key));
}

// Intl formatters are expensive to construct; build them once.
const FMT_DAY = new Intl.DateTimeFormat(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
const FMT_DOW = new Intl.DateTimeFormat(undefined, { weekday: 'narrow' });
const FMT_SHORT = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' });
const FMT_TIME = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' });

export const shortDow = (key: string) => FMT_DOW.format(fromKey(key));
export const shortDate = (key: string) => FMT_SHORT.format(fromKey(key));

export function formatTime(ts: number | string): string {
  return FMT_TIME.format(new Date(ts));
}

export function relativeTime(ts: number, now = Date.now()): string {
  const s = Math.round((now - ts) / 1000);
  if (s < 60) return 'just now';
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  return `${Math.round(h / 24)} d ago`;
}
