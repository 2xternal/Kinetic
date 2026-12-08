import { useMemo, useState } from 'react';
import { Scale, Trash2 } from 'lucide-react';
import { useStore } from '../store/useStore';
import { useDays, type DaySummary } from '../store/selectors';
import { useNav } from '../router';
import { addDays, fromKey, keysBetween, shortDate, shortDow, todayKey, formatDay } from '../lib/dates';
import { MEAL_LABELS, macroSplit, sumNutrients, entriesByMeal, totalsFor } from '../lib/nutrition';
import { formatVolume, kgToDisplay, displayToKg, weightUnit } from '../lib/units';
import { BackBar, NumberField, Segmented } from '../components/ui';
import { BarChart, LineChart, Donut, type Datum } from '../components/charts';
import { MonthCalendar } from '../components/DateStrip';
import { WORKOUT_META } from './activity/meta';
import type { MealType, WorkoutType } from '../types';
import { isMinor } from '../lib/energy';
import { swimDist } from './Activity';

type Range = 'day' | 'week' | 'month' | 'year' | 'custom';
const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

interface Bucket { key: string; label: string; days: DaySummary[] }

export function Analytics() {
  const { selectedDate, setDate, profile, weights, addWeight, deleteWeight, settings } = useStore();
  const hide = settings.hideCalories;
  const setTab = useNav((s) => s.setTab);
  const [range, setRange] = useState<Range>('week');
  const today = todayKey();
  const [custom, setCustom] = useState({ from: addDays(today, -13), to: today });
  const [err, setErr] = useState<string | null>(null);
  const [w, setW] = useState<number | undefined>();
  const u = profile.units;

  const [from, to] = useMemo((): [string, string] => {
    switch (range) {
      case 'day': return [selectedDate, selectedDate];
      case 'week': return [addDays(selectedDate, -6), selectedDate];
      case 'month': return [addDays(selectedDate, -29), selectedDate];
      case 'year': return [addDays(selectedDate, -364), selectedDate];
      default: return [custom.from, custom.to];
    }
  }, [range, selectedDate, custom]);
  const keys = useMemo(() => keysBetween(from, to), [from, to]);
  const days = useDays(keys);
  const logged = days.filter((d) => d.entries.length > 0);
  // Today is still in progress, so multi-day averages use completed days only.
  const inProgress = range !== 'day' && to === today && logged.some((d) => d.date !== today);
  const complete = inProgress ? logged.filter((d) => d.date !== today) : logged;

  const buckets: Bucket[] = useMemo(() => {
    if (days.length <= 62) return days.map((d) => ({ key: d.date, label: days.length <= 7 ? shortDow(d.date) : shortDate(d.date), days: [d] }));
    const m = new Map<string, Bucket>();
    for (const d of days) {
      const k = d.date.slice(0, 7);
      if (!m.has(k)) m.set(k, { key: k, label: fromKey(`${k}-01`).toLocaleDateString(undefined, { month: 'short' }), days: [] });
      m.get(k)!.days.push(d);
    }
    return [...m.values()];
  }, [days]);
  const monthly = days.length > 62;
  const per = (b: Bucket, f: (d: DaySummary) => number, onlyLogged = true) => {
    const src = onlyLogged ? b.days.filter((d) => d.entries.length) : b.days;
    return src.length ? avg(src.map(f)) : undefined;
  };
  const series = (f: (b: Bucket) => Record<string, number | undefined>): Datum[] => buckets.map((b) => ({ key: b.key, label: b.label, values: f(b) }));

  const tot = sumNutrients(complete.map((d) => d.totals));
  const n = Math.max(1, complete.length);
  const split = macroSplit(tot);
  const avgIn = tot.kcal / n;
  const avgOut = avg(complete.map((d) => d.energy.total));
  const workouts = days.flatMap((d) => d.workouts);
  const trainingDays = days.filter((d) => d.workouts.length).length;
  const minutesBy = workouts.reduce<Record<string, number>>((a, x) => ({ ...a, [x.type]: (a[x.type] ?? 0) + x.durationMin }), {});
  const swimKm = swimDistKm(days);
  const weightSeries = weights.filter((x) => x.date >= from && x.date <= to).sort((a, b) => a.date.localeCompare(b.date));

  // Data-driven observations from recorded data only.
  const observations: string[] = [];
  if (logged.length >= 5) {
    const t = logged.filter((d) => d.dayType === 'training'), r = logged.filter((d) => d.dayType === 'rest');
    if (t.length >= 2 && r.length >= 2) {
      const diff = avg(t.map((d) => d.totals.carbs)) - avg(r.map((d) => d.totals.carbs));
      observations.push(`You eat ${Math.abs(Math.round(diff))} g ${diff >= 0 ? 'more' : 'less'} carbohydrate on training days than rest days.`);
    }
    const byDow = new Map<number, number[]>();
    for (const d of logged) { const k = fromKey(d.date).getDay(); byDow.set(k, [...(byDow.get(k) ?? []), d.totals.protein]); }
    const ranked = [...byDow.entries()].filter(([, v]) => v.length >= 2).map(([k, v]) => [k, avg(v)] as const).sort((a, b) => a[1] - b[1]);
    if (ranked.length >= 3) observations.push(`Protein is lowest on ${new Date(2024, 0, 7 + ranked[0][0]).toLocaleDateString(undefined, { weekday: 'long' })}s (${Math.round(ranked[0][1])} g on average).`);
  }
  const rec = days.filter((d) => d.merged.recovery && d.merged.sleepMin);
  if (rec.length >= 7) {
    const longS = rec.filter((d) => d.merged.sleepMin!.value >= 450), shortS = rec.filter((d) => d.merged.sleepMin!.value < 450);
    if (longS.length >= 2 && shortS.length >= 2) observations.push(`Recovery averages ${Math.round(avg(longS.map((d) => d.merged.recovery!.value)))}% after 7.5 h+ of sleep vs ${Math.round(avg(shortS.map((d) => d.merged.recovery!.value)))}% after shorter nights.`);
  }
  if (days.some((d) => d.hasDemo)) observations.push('This period includes simulated demo data.');

  const meals = entriesByMeal(days[days.length - 1]?.entries ?? []);

  return (
    <div className="screen">
      <BackBar title="Analytics" />
      <div className="stack">
        <Segmented<Range> label="Range" value={range} onChange={setRange} options={[
          { value: 'day', label: 'Day' }, { value: 'week', label: 'Week' }, { value: 'month', label: 'Month' }, { value: 'year', label: 'Year' }, { value: 'custom', label: 'Custom' },
        ]} />
        {range === 'custom' && (
          <div className="card grid2">
            <label className="field"><span>From</span><input className="input" type="date" value={custom.from} max={today} onChange={(e) => {
              const v = e.target.value; if (!v) return;
              if (v > custom.to) return setErr('Start must be before end.');
              if (keysBetween(v, custom.to).length > 731) return setErr('Choose up to two years.');
              setErr(null); setCustom({ ...custom, from: v });
            }} /></label>
            <label className="field"><span>To</span><input className="input" type="date" value={custom.to} max={today} onChange={(e) => {
              const v = e.target.value; if (!v) return;
              if (v < custom.from) return setErr('End must be after start.');
              setErr(null); setCustom({ ...custom, to: v > today ? today : v });
            }} /></label>
            {err && <div className="err" style={{ gridColumn: '1 / -1' }}>{err}</div>}
          </div>
        )}
        <div className="faint" style={{ fontSize: 13, padding: '0 4px' }}>{range === 'day' ? formatDay(from) : `${shortDate(from)} – ${shortDate(to)}`} · {logged.length} of {days.length} days with food logged</div>

        <div className="card">
          <div className="card-h"><h2>Average daily intake</h2>{inProgress && <span className="faint" style={{ fontSize: 12 }}>Excludes today</span>}</div>
          {complete.length === 0 && <div className="hint" style={{ marginBottom: 8 }}>No completed days with food logged in this range yet.</div>}
          <div className="grid2" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(7.5em, 1fr))' }}>
            {!hide && <>
              <div className="stat"><div className="l">Eaten</div><div className="v">{complete.length ? Math.round(avgIn).toLocaleString() : '–'}<small>kcal</small></div></div>
              <div className="stat"><div className="l">Burned</div><div className="v">{complete.length ? Math.round(avgOut).toLocaleString() : '–'}<small>kcal</small></div></div>
              {!isMinor(profile) && <div className="stat"><div className="l">Balance</div><div className="v">{complete.length ? `${avgIn - avgOut >= 0 ? '+' : ''}${Math.round(avgIn - avgOut)}` : '–'}</div></div>}
            </>}
            <div className="stat"><div className="l">Protein</div><div className="v">{Math.round(tot.protein / n)}<small>g</small></div></div>
            <div className="stat"><div className="l">Carbs</div><div className="v">{Math.round(tot.carbs / n)}<small>g</small></div></div>
            <div className="stat"><div className="l">Fat</div><div className="v">{Math.round(tot.fat / n)}<small>g</small></div></div>
          </div>
        </div>

        {range !== 'day' && !hide && (
          <div className="card">
            <div className="card-h"><h2>Energy in vs out</h2>{monthly && <span className="faint" style={{ fontSize: 12 }}>Monthly averages</span>}</div>
            <BarChart data={series((b) => ({ in: per(b, (d) => d.totals.kcal), out: per(b, (d) => d.energy.total, false) || undefined }))}
              series={[{ key: 'in', label: 'Eaten', color: 'var(--accent)' }, { key: 'out', label: 'Burned', color: 'var(--energy)' }]}
              format={(v) => `${Math.round(v).toLocaleString()} kcal`} onSelect={monthly ? undefined : (k) => setDate(k)} selected={monthly ? undefined : selectedDate} />
          </div>
        )}

        <div className="card">
          <div className="card-h"><h2>Macronutrient distribution</h2></div>
          <div className="row" style={{ gap: 18 }}>
            <Donut size={112} parts={[{ label: 'Protein', value: split.protein, color: 'var(--protein)' }, { label: 'Carbs', value: split.carbs, color: 'var(--carbs)' }, { label: 'Fat', value: split.fat, color: 'var(--fat)' }]}>
              <span className="faint" style={{ fontSize: 12 }}>of kcal</span>
            </Donut>
            <div className="grow stack" style={{ gap: 8 }}>
              {([['Protein', split.protein, 'var(--protein)'], ['Carbohydrate', split.carbs, 'var(--carbs)'], ['Fat', split.fat, 'var(--fat)']] as const).map(([l, v, c]) => (
                <div key={l} className="row between" style={{ fontSize: 15 }}><span className="row" style={{ gap: 8 }}><i className="dot" style={{ background: c }} />{l}</span><b className="num">{Math.round(v * 100)}%</b></div>
              ))}
            </div>
          </div>
          {range !== 'day' ? (
            <div style={{ marginTop: 14 }}>
              <div className="eyebrow" style={{ marginBottom: 4 }}>Average grams per logged day</div>
              <BarChart stacked height={140} data={series((b) => ({ p: per(b, (d) => d.totals.protein), c: per(b, (d) => d.totals.carbs), f: per(b, (d) => d.totals.fat) }))}
                series={[{ key: 'p', label: 'Protein', color: 'var(--protein)' }, { key: 'c', label: 'Carbs', color: 'var(--carbs)' }, { key: 'f', label: 'Fat', color: 'var(--fat)' }]} format={(v) => `${Math.round(v)} g`} />
            </div>
          ) : (
            <div style={{ marginTop: 14 }}>
              <BarChart height={140} legend={false} data={(Object.keys(meals) as MealType[]).filter((m) => meals[m].length).map((m) => ({ key: m, label: MEAL_LABELS[m].slice(0, 6), values: { k: totalsFor(meals[m]).kcal } }))}
                series={[{ key: 'k', label: 'Calories', color: 'var(--accent)' }]} format={(v) => `${Math.round(v)} kcal`} />
            </div>
          )}
        </div>

        <div className="card">
          <div className="card-h"><h2>Training</h2></div>
          <div className="grid3" style={{ marginBottom: 12 }}>
            <div className="stat"><div className="l">Sessions</div><div className="v">{workouts.length}</div></div>
            <div className="stat"><div className="l">Training days</div><div className="v">{trainingDays}</div></div>
            <div className="stat"><div className="l">Hours</div><div className="v">{(workouts.reduce((a, x) => a + x.durationMin, 0) / 60).toFixed(1)}</div></div>
          </div>
          {range !== 'day' && days.length >= 7 && <div className="hint" style={{ marginBottom: 8 }}>Frequency: {(workouts.length / (days.length / 7)).toFixed(1)} sessions per week on average.</div>}
          {range !== 'day' && (
            <BarChart stacked height={140} data={series((b) => {
              const v: Record<string, number> = {};
              for (const d of b.days) for (const x of d.workouts) v[x.type] = (v[x.type] ?? 0) + x.durationMin;
              return v;
            })} series={(Object.keys(WORKOUT_META) as WorkoutType[]).filter((t) => minutesBy[t]).map((t) => ({ key: t, label: WORKOUT_META[t].label, color: WORKOUT_META[t].color }))}
              format={(v) => `${Math.round(v)} min`} />
          )}
        </div>

        {range !== 'day' && swimKm > 0 && (
          <div className="card">
            <div className="card-h"><h2>Swimming distance</h2><span className="faint" style={{ fontSize: 13 }}>Total {swimDist(swimKm, u)}</span></div>
            <BarChart height={130} legend={false} data={series((b) => { const m = b.days.flatMap((d) => d.workouts).filter((w) => w.type === 'swim').reduce((a, w) => a + (w.distanceKm ?? 0), 0); return { s: m ? (u === 'metric' ? m * 1000 : (m * 1000) / 0.9144) : undefined }; })}
              series={[{ key: 's', label: 'Swim', color: 'var(--carbs)' }]} format={(v) => `${Math.round(v).toLocaleString()} ${u === 'metric' ? 'm' : 'yd'}`} />
            <div className="hint" style={{ marginTop: 6 }}>{monthly ? 'Monthly totals.' : 'Daily totals.'} Sessions without a distance are not included.</div>
          </div>
        )}

        {range !== 'day' && (
          <>
            <div className="card">
              <div className="card-h"><h2>Hydration</h2><span className="faint" style={{ fontSize: 13 }}>{days.some((d) => d.waterMl) ? `Avg ${formatVolume(avg(days.filter((d) => d.waterMl).map((d) => d.waterMl)), u)} on logged days` : 'No water logged'}</span></div>
              <BarChart height={130} legend={false} data={series((b) => ({ w: avgOrU(b.days.map((d) => (d.waterMl ? d.waterMl : undefined))) }))}
                series={[{ key: 'w', label: 'Water', color: 'var(--water)' }]} target={{ value: days[days.length - 1]?.targets.waterMl ?? 0, label: 'Target' }} format={(v) => formatVolume(v, u)} />
            </div>
            <div className="card">
              <div className="card-h"><h2>Sleep & recovery</h2></div>
              <LineChart height={130} legend={false} data={series((b) => ({ rec: avgOrU(b.days.map((d) => d.merged.recovery?.value)) }))}
                series={[{ key: 'rec', label: 'Recovery', color: 'var(--good)' }]} format={(v) => `${Math.round(v)}%`} yMin={0} />
              <div className="eyebrow" style={{ margin: '10px 0 4px' }}>Sleep</div>
              <BarChart height={110} legend={false} data={series((b) => ({ s: avgOrU(b.days.map((d) => (d.merged.sleepMin ? d.merged.sleepMin.value / 60 : undefined))) }))}
                series={[{ key: 's', label: 'Sleep', color: 'var(--demo)' }]} target={{ value: 8, label: '8 h' }} format={(v) => `${v.toFixed(1)} h`} />
            </div>
          </>
        )}

        {!hide && <div className="card">
          <div className="card-h"><h2>Body weight</h2><span className="faint" style={{ fontSize: 13 }}>Optional</span></div>
          {weightSeries.length >= 2 ? (
            <LineChart area height={140} legend={false} data={weightSeries.map((x) => ({ key: x.date, label: shortDate(x.date), values: { w: +kgToDisplay(x.kg, u).toFixed(1) } }))}
              series={[{ key: 'w', label: `Weight (${weightUnit(u)})`, color: 'var(--accent)' }]} format={(v) => `${v.toFixed(1)} ${weightUnit(u)}`} />
          ) : <div className="hint">Log at least two weigh-ins in this range to see a trend.</div>}
          <form className="row" style={{ marginTop: 12, alignItems: 'end' }} onSubmit={(e) => { e.preventDefault(); if (w) { try { addWeight(selectedDate, +displayToKg(w, u).toFixed(2)); setW(undefined); useStore.getState().toast('Weight saved'); } catch (er) { useStore.getState().toast((er as Error).message); } } }}>
            <div className="grow"><NumberField label={`Weight on ${formatDay(selectedDate)}`} unit={weightUnit(u)} value={w} onChange={setW} optional min={20} max={700} /></div>
            <button className="btn primary" type="submit" disabled={!w}><Scale size={16} /> Save</button>
          </form>
          {weightSeries.length > 0 && (
            <details style={{ marginTop: 10 }}>
              <summary className="faint" style={{ fontSize: 14, cursor: 'pointer' }}>{weightSeries.length} {weightSeries.length === 1 ? 'entry' : 'entries'}</summary>
              {[...weightSeries].reverse().map((x) => (
                <div key={x.date} className="kv"><span>{shortDate(x.date)}</span><span className="row" style={{ gap: 4 }}>{kgToDisplay(x.kg, u).toFixed(1)} {weightUnit(u)}
                  <button className="icon-btn" style={{ width: 32, height: 32 }} aria-label={`Delete weight for ${x.date}`} onClick={() => deleteWeight(x.date)}><Trash2 size={15} /></button></span></div>
              ))}
            </details>
          )}
        </div>}

        <div className="card">
          <div className="card-h"><h2>Calendar</h2><span className="faint" style={{ fontSize: 12 }}>{hide || isMinor(profile) ? 'Days with logs' : 'Coloured by energy balance'}</span></div>
          <CalendarByBalance neutral={hide || isMinor(profile)} onPick={(k) => { setDate(k); setTab('nutrition'); }} />
        </div>

        {observations.length > 0 && (
          <div className="card">
            <div className="card-h"><h2>Performance insights</h2></div>
            <ul style={{ margin: 0, paddingLeft: 18, display: 'grid', gap: 8, fontSize: 15 }}>{observations.map((o) => <li key={o}>{o}</li>)}</ul>
          </div>
        )}

        <div className="card flush">
          <div className="card-h" style={{ padding: '14px 16px 4px' }}><h2>History</h2></div>
          {logged.length === 0 && <div className="hint" style={{ padding: 16 }}>No food logged in this range.</div>}
          {[...logged].reverse().slice(0, 60).map((d) => (
            <button key={d.date} className="li" onClick={() => { setDate(d.date); setTab('nutrition'); }}>
              <div className="grow"><div className="t">{formatDay(d.date)}</div><div className="s num">P {Math.round(d.totals.protein)} · C {Math.round(d.totals.carbs)} · F {Math.round(d.totals.fat)}{d.workouts.length ? ` · ${d.workouts.length} session${d.workouts.length > 1 ? 's' : ''}` : ''}</div></div>
              {!hide && <div className="r"><b className="num">{Math.round(d.totals.kcal).toLocaleString()}</b> <span className="faint" style={{ fontSize: 13 }}>kcal</span></div>}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

const swimDistKm = (days: DaySummary[]) => days.flatMap((d) => d.workouts).filter((w) => w.type === 'swim').reduce((a, w) => a + (w.distanceKm ?? 0), 0);
const avgOrU = (xs: (number | undefined)[]) => { const v = xs.filter((x): x is number => typeof x === 'number'); return v.length ? avg(v) : undefined; };

function CalendarByBalance({ onPick, neutral }: { onPick(k: string): void; neutral?: boolean }) {
  const selected = useStore((s) => s.selectedDate);
  const keys = useMemo(() => keysBetween(addDays(todayKey(), -400), todayKey()), []);
  const days = useDays(keys);
  const map = useMemo(() => new Map(days.filter((d) => d.entries.length).map((d) => [d.date, d.energy.balance ?? 0])), [days]);
  const trained = useMemo(() => new Set(days.filter((d) => d.workouts.length).map((d) => d.date)), [days]);
  if (neutral) {
    return (
      <>
        <MonthCalendar value={selected} onPick={onPick} tone={(k) => (map.has(k) ? 'color-mix(in srgb, var(--accent-bg) 80%, black)' : trained.has(k) ? 'color-mix(in srgb, var(--good) 70%, black)' : undefined)} />
        <div className="legend"><span><i className="dot" style={{ background: 'var(--accent-bg)' }} />Food logged</span><span><i className="dot" style={{ background: 'var(--good)' }} />Training only</span></div>
      </>
    );
  }
  return (
    <>
      <MonthCalendar value={selected} onPick={onPick} tone={(k) => {
        const b = map.get(k);
        if (b === undefined) return undefined;
        return Math.abs(b) <= 250 ? 'color-mix(in srgb, var(--good) 85%, black)' : b > 0 ? 'color-mix(in srgb, var(--accent) 85%, black)' : 'color-mix(in srgb, var(--warn) 85%, black)';
      }} />
      <div className="legend">
        <span><i className="dot" style={{ background: 'var(--good)' }} />Within 250 kcal</span>
        <span><i className="dot" style={{ background: 'var(--accent)' }} />Surplus</span>
        <span><i className="dot" style={{ background: 'var(--warn)' }} />Deficit</span>
      </div>
    </>
  );
}
