import { useMemo, useState } from 'react';
import { Plus, PenLine, Flame, Footprints, Dumbbell, Utensils } from 'lucide-react';
import type { DayType, Workout, WorkoutType } from '../types';
import { useStore } from '../store/useStore';
import { useDay, useDays } from '../store/selectors';
import { useNav } from '../router';
import { rangeKeys, shortDow, formatTime, todayKey } from '../lib/dates';
import { workoutLoad } from '../lib/energy';
import { totalsFor } from '../lib/nutrition';
import { formatVolume, kmToDisplay, distUnit } from '../lib/units';
import { DateStrip } from '../components/DateStrip';
import { BarChart, LineChart } from '../components/charts';
import { Empty, Segmented, SourceBadge } from '../components/ui';
import { WORKOUT_META, INTENSITY_LABEL } from './activity/meta';
import { WorkoutSheet } from './activity/WorkoutSheet';
import { ManualDailySheet } from './activity/ManualDailySheet';
import { useAddContext } from './food/addContext';

const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

export function Activity() {
  const { selectedDate: date, profile, dayTypes, setDayType } = useStore();
  const day = useDay(date);
  const keys14 = useMemo(() => rangeKeys(date, 14), [date]);
  const keys28 = useMemo(() => rangeKeys(date, 28), [date]);
  const days14 = useDays(keys14);
  const days28 = useDays(keys28);
  const week = days14.slice(7);
  const [sheet, setSheet] = useState<null | 'add' | 'manual'>(null);
  const [editing, setEditing] = useState<Workout | null>(null);
  const setTab = useNav((s) => s.setTab);
  const setMeal = useAddContext((s) => s.setMeal);
  const e = day.energy;
  const u = profile.units;

  const weekMin = week.reduce((a, d) => a + d.trainingMin, 0);
  const prevWeekMin = days14.slice(0, 7).reduce((a, d) => a + d.trainingMin, 0);
  const weekSessions = week.reduce((a, d) => a + d.workouts.length, 0);
  const weekLoad = week.reduce((a, d) => a + d.workouts.reduce((x, w) => x + workoutLoad(w), 0), 0);
  const swimKm = week.flatMap((d) => d.workouts).filter((w) => w.type === 'swim').reduce((a, w) => a + (w.distanceKm ?? 0), 0);

  const logged = days28.filter((d) => d.entries.length > 0);
  const tDays = logged.filter((d) => d.dayType === 'training');
  const rDays = logged.filter((d) => d.dayType === 'rest');
  const perKg = (g: number) => (profile.weightKg ? `${(g / profile.weightKg).toFixed(1)} g/kg` : `${Math.round(g)} g`);

  const pre = totalsFor(day.entries.filter((x) => x.meal === 'pre_workout'));
  const post = totalsFor(day.entries.filter((x) => x.meal === 'post_workout'));
  const dayTypeValue: DayType | 'auto' = (dayTypes[date] as DayType | undefined) ?? 'auto';

  return (
    <div className="screen">
      <div className="topbar"><h1>Activity</h1>
        <button className="btn primary sm" onClick={() => setSheet('add')}><Plus size={16} /> Session</button></div>
      <div className="stack">
        <DateStrip />

        {profile.athleteMode && (
          <div className="card">
            <div className="card-h" style={{ marginBottom: 10 }}><h2>Day type</h2><span className="badge accent">{day.dayType === 'training' ? 'Training day' : 'Rest day'}</span></div>
            <Segmented<DayType | 'auto'> label="Day type" value={dayTypeValue} onChange={(v) => setDayType(date, v === 'auto' ? null : v)}
              options={[{ value: 'auto', label: 'Auto' }, { value: 'training', label: 'Training' }, { value: 'rest', label: 'Rest' }]} />
            <div className="hint" style={{ marginTop: 8 }}>
              {dayTypeValue === 'auto' ? 'Auto marks any day with a logged session as a training day. ' : ''}
              Targets today: {day.targets.kcal.toLocaleString()} kcal, {day.targets.carbs} g carbohydrate{day.dayType === 'training' ? ' (raised for training)' : ''}.
            </div>
          </div>
        )}

        <div className="card">
          <div className="card-h"><h2>Energy expenditure</h2><button className="btn ghost sm" onClick={() => setSheet('manual')}><PenLine size={15} /> Enter</button></div>
          <div className="grid3">
            <div className="stat"><div className="l">Resting</div><div className="v">{e.resting.toLocaleString()}</div><SourceBadge source={e.restingSource} /></div>
            <div className="stat"><div className="l">Active</div><div className="v">{e.active.toLocaleString()}</div>{e.activeSources.length ? <SourceBadge source={e.activeSources.includes('demo') ? 'demo' : e.activeSources[0]} /> : <span className="badge">No data</span>}</div>
            <div className="stat"><div className="l">Total</div><div className="v" style={{ color: 'var(--energy)' }}>{e.total.toLocaleString()}</div><span className="faint" style={{ fontSize: 12 }}>kcal</span></div>
          </div>
          <div className="divider" />
          <div className="row between" style={{ fontSize: 14 }}>
            <span className="row muted" style={{ gap: 6 }}><Footprints size={15} /> Steps</span>
            <span className="row" style={{ gap: 6 }}><b className="num">{day.merged.steps ? Math.round(day.merged.steps.value).toLocaleString() : '–'}</b>{day.merged.steps && <SourceBadge source={day.merged.steps.source} />}</span>
          </div>
          {e.restingSource === 'estimate' && <div className="hint" style={{ marginTop: 8 }}>Resting energy estimated with the Mifflin-St Jeor equation from your profile.</div>}
        </div>

        <section className="card flush" aria-label="Sessions">
          <div className="card-h" style={{ padding: '14px 16px 4px' }}><h2>Sessions</h2><span className="faint num" style={{ fontSize: 13 }}>{day.workouts.length} · {Math.round(day.trainingMin)} min</span></div>
          {day.workouts.length === 0 ? (
            <Empty icon={<Dumbbell size={28} />} title="No sessions" body="Log a swim, run, ride or strength session, or sync a wearable." action={<button className="btn sm" onClick={() => setSheet('add')}>Log session</button>} />
          ) : day.workouts.map((w) => (
            <button key={w.id} className="li" onClick={() => setEditing(w)}>
              <span className="ico" style={{ color: WORKOUT_META[w.type].color }}>{WORKOUT_META[w.type].icon(17)}</span>
              <div className="grow" style={{ minWidth: 0 }}>
                <div className="t">{WORKOUT_META[w.type].label} · {w.durationMin} min</div>
                <div className="s">{formatTime(w.start)} · {INTENSITY_LABEL[w.intensity]}{w.distanceKm ? ` · ${kmToDisplay(w.distanceKm, u).toFixed(w.type === 'swim' ? 2 : 1)} ${distUnit(u)}` : ''}{w.avgHr ? ` · ${w.avgHr} bpm` : ''}</div>
              </div>
              <div className="r" style={{ display: 'grid', justifyItems: 'end', gap: 2 }}><span className="num">{w.kcal} kcal</span><SourceBadge source={w.source} simulates={w.simulates} /></div>
            </button>
          ))}
        </section>

        {profile.athleteMode && day.workouts.length > 0 && (
          <div className="card">
            <div className="card-h"><h2>Fueling around training</h2></div>
            <div className="grid2">
              {([['Pre-workout', pre, 'pre_workout'], ['Post-workout', post, 'post_workout']] as const).map(([l, n, m]) => (
                <div key={l} style={{ background: 'var(--card-2)', borderRadius: 14, padding: 12 }}>
                  <div className="faint" style={{ fontSize: 13 }}>{l}</div>
                  <div className="num" style={{ font: '600 20px/1.3 var(--font-display)' }}>{Math.round(n.kcal)} <span className="faint" style={{ fontSize: 12 }}>kcal</span></div>
                  <div className="faint num" style={{ fontSize: 12 }}>C {Math.round(n.carbs)} g · P {Math.round(n.protein)} g</div>
                  <button className="btn sm block" style={{ marginTop: 8 }} onClick={() => { setMeal(m); setTab('add'); }}><Utensils size={14} /> Log</button>
                </div>
              ))}
            </div>
            <div className="hint" style={{ marginTop: 10 }}>Common sports-nutrition guidance: carbohydrate 1–4 h before hard sessions, and protein (about 0.3 g/kg) with carbohydrate after.</div>
          </div>
        )}

        <div className="card">
          <div className="card-h"><h2>Weekly training volume</h2><span className="faint" style={{ fontSize: 13 }}>Last 7 days</span></div>
          <div className="grid3" style={{ marginBottom: 12 }}>
            <div className="stat"><div className="l">Time</div><div className="v">{(weekMin / 60).toFixed(1)}<small>h</small></div>
              <span className="faint" style={{ fontSize: 12 }}>{prevWeekMin ? `${weekMin >= prevWeekMin ? '+' : ''}${Math.round(((weekMin - prevWeekMin) / prevWeekMin) * 100)}% vs prior` : '—'}</span></div>
            <div className="stat"><div className="l">Sessions</div><div className="v">{weekSessions}</div><span className="faint" style={{ fontSize: 12 }}>Load {Math.round(weekLoad)}</span></div>
            <div className="stat"><div className="l">Swim</div><div className="v">{kmToDisplay(swimKm, u).toFixed(1)}<small>{distUnit(u)}</small></div></div>
          </div>
          <BarChart stacked height={150} data={week.map((d) => {
            const v: Record<string, number> = {};
            for (const w of d.workouts) v[w.type] = (v[w.type] ?? 0) + w.durationMin;
            return { key: d.date, label: shortDow(d.date), values: v };
          })} series={(['swim', 'run', 'cycle', 'strength', 'other'] as WorkoutType[]).map((t) => ({ key: t, label: WORKOUT_META[t].label, color: WORKOUT_META[t].color }))}
            format={(v) => `${Math.round(v)} min`} selected={date} onSelect={(k) => useStore.getState().setDate(k)} />
        </div>

        <div className="card">
          <div className="card-h"><h2>Recovery trends</h2><span className="faint" style={{ fontSize: 13 }}>14 days</span></div>
          {days14.some((d) => d.merged.hrv || d.merged.restingHr) ? (
            <>
              <LineChart height={150} data={days14.map((d) => ({ key: d.date, label: shortDow(d.date), values: { hrv: d.merged.hrv?.value, rhr: d.merged.restingHr?.value } }))}
                series={[{ key: 'hrv', label: 'HRV (ms)', color: 'var(--good)' }, { key: 'rhr', label: 'Resting HR (bpm)', color: 'var(--danger)' }]} />
              <div className="divider" />
              <BarChart height={110} data={days14.map((d) => ({ key: d.date, label: shortDow(d.date), values: { sleep: d.merged.sleepMin ? d.merged.sleepMin.value / 60 : undefined } }))}
                series={[{ key: 'sleep', label: 'Sleep (h)', color: 'var(--demo)' }]} target={{ value: 8, label: '8 h' }} format={(v) => `${v.toFixed(1)} h`} />
            </>
          ) : <div className="hint">HRV, resting heart rate and sleep appear here from a connected wearable or manual entry.</div>}
        </div>

        {profile.athleteMode && (
          <div className="card">
            <div className="card-h"><h2>Training vs nutrition</h2><span className="faint" style={{ fontSize: 13 }}>28 days</span></div>
            {tDays.length && rDays.length ? (
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }} className="num">
                  <thead><tr className="faint" style={{ fontSize: 12, textAlign: 'right' }}><th style={{ textAlign: 'left', fontWeight: 500 }}>Avg / day</th><th style={{ fontWeight: 500 }}>Training ({tDays.length})</th><th style={{ fontWeight: 500 }}>Rest ({rDays.length})</th></tr></thead>
                  <tbody>
                    {([
                      ['Energy in', (ds: typeof tDays) => `${Math.round(avg(ds.map((d) => d.totals.kcal))).toLocaleString()}`],
                      ['Burned', (ds: typeof tDays) => `${Math.round(avg(ds.map((d) => d.energy.total))).toLocaleString()}`],
                      ['Balance', (ds: typeof tDays) => { const b = Math.round(avg(ds.map((d) => d.energy.balance))); return `${b > 0 ? '+' : ''}${b}`; }],
                      ['Carbohydrate', (ds: typeof tDays) => perKg(avg(ds.map((d) => d.totals.carbs)))],
                      ['Protein', (ds: typeof tDays) => perKg(avg(ds.map((d) => d.totals.protein)))],
                      ['Water', (ds: typeof tDays) => formatVolume(avg(ds.map((d) => d.waterMl)), u)],
                    ] as const).map(([l, f]) => (
                      <tr key={l} style={{ borderTop: '1px solid var(--line)' }}><td style={{ padding: '9px 0' }}>{l}</td><td style={{ textAlign: 'right' }}>{f(tDays)}</td><td style={{ textAlign: 'right' }}>{f(rDays)}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : <div className="hint">Log food on both training and rest days to compare how you fuel each.</div>}
          </div>
        )}
        {date === todayKey() && !day.metrics.length && (
          <button className="btn block" onClick={() => useNav.getState().push({ name: 'integrations' })}><Flame size={16} /> Connect Apple Health or Garmin</button>
        )}
      </div>
      {sheet === 'add' && <WorkoutSheet date={date} onClose={() => setSheet(null)} />}
      {sheet === 'manual' && <ManualDailySheet date={date} onClose={() => setSheet(null)} />}
      {editing && <WorkoutSheet date={date} workout={editing} onClose={() => setEditing(null)} />}
    </div>
  );
}
