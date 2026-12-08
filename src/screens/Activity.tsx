import { useMemo, useState } from 'react';
import { Plus, PenLine, Link2, Dumbbell, Utensils, CalendarPlus, Check, ChevronRight, Trophy, Waves } from 'lucide-react';
import type { DayType, PlannedSession, Workout, WorkoutType } from '../types';
import { useStore } from '../store/useStore';
import { useDay, useDays, type DaySummary } from '../store/selectors';
import { useNav } from '../router';
import { rangeKeys, shortDow, formatTime, todayKey } from '../lib/dates';
import { carbGuidance, swimPacePer100, workoutLoad } from '../lib/energy';
import { totalsFor } from '../lib/nutrition';
import { formatVolume, kmToDisplay, distUnit } from '../lib/units';
import { DateStrip } from '../components/DateStrip';
import { BarChart, LineChart } from '../components/charts';
import { Empty, Segmented, SourceBadge } from '../components/ui';
import { WORKOUT_META, WORKOUT_TYPES, INTENSITY_LABEL, STROKE_LABEL, POOL_LABEL, formatPace } from './activity/meta';
import { WorkoutSheet } from './activity/WorkoutSheet';
import { PlannedSheet } from './activity/PlannedSheet';
import { ManualDailySheet } from './activity/ManualDailySheet';
import { useAddContext } from './food/addContext';

const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const load = (d: DaySummary) => sum(d.workouts.map((w) => workoutLoad(w)));

/** Human-readable swim distance: metres (or yards) for swims. */
export function swimDist(km: number, units: 'metric' | 'imperial') {
  return units === 'metric' ? `${Math.round(km * 1000).toLocaleString()} m` : `${Math.round((km * 1000) / 0.9144).toLocaleString()} yd`;
}

export function Activity() {
  const { selectedDate: date, profile, dayTypes, setDayType, settings } = useStore();
  const day = useDay(date);
  const keys28 = useMemo(() => rangeKeys(date, 28), [date]);
  const days28 = useDays(keys28);
  const week = days28.slice(21);
  const prevWeek = days28.slice(14, 21);
  const [sheet, setSheet] = useState<null | 'add' | 'manual' | 'plan'>(null);
  const [editing, setEditing] = useState<Workout | null>(null);
  const [editPlan, setEditPlan] = useState<PlannedSession | null>(null);
  const [completing, setCompleting] = useState<PlannedSession | null>(null);
  const { setTab, push } = useNav();
  const setMeal = useAddContext((s) => s.setMeal);
  const e = day.energy;
  const u = profile.units;
  const hide = settings.hideCalories;
  const today = todayKey();

  const weekMin = sum(week.map((d) => d.trainingMin));
  const prevWeekMin = sum(prevWeek.map((d) => d.trainingMin));
  const weekSessions = sum(week.map((d) => d.workouts.length));
  const weekLoad = sum(week.map(load));
  const swimKmWeek = sum(week.flatMap((d) => d.workouts).filter((w) => w.type === 'swim').map((w) => w.distanceKm ?? 0));
  const monthWorkouts = days28.flatMap((d) => d.workouts);
  const monthMin = sum(monthWorkouts.map((w) => w.durationMin));
  const swimKmMonth = sum(monthWorkouts.filter((w) => w.type === 'swim').map((w) => w.distanceKm ?? 0));
  const daysWithSessions = days28.filter((d) => d.workouts.length).length;
  const firstSession = days28.findIndex((d) => d.workouts.length);
  // Load trend only when there is at least three weeks of history in the window.
  const enoughForTrend = firstSession >= 0 && firstSession <= 7;
  const chronicWeekly = sum(days28.map(load)) / 4;

  const logged = days28.filter((d) => d.entries.length > 0 && d.date !== today);
  const tDays = logged.filter((d) => d.dayType !== 'rest');
  const rDays = logged.filter((d) => d.dayType === 'rest');
  const perKg = (g: number) => (profile.weightKg ? `${(g / profile.weightKg).toFixed(1)} g/kg` : `${Math.round(g)} g`);

  const pre = totalsFor(day.entries.filter((x) => x.meal === 'pre_workout'));
  const post = totalsFor(day.entries.filter((x) => x.meal === 'post_workout'));
  const dayTypeValue: DayType | 'auto' = (dayTypes[date] as DayType | undefined) ?? 'auto';
  const guide = carbGuidance(day.trainingMin + day.plannedMin);
  const autoLabel = day.autoType === 'competition' ? 'a competition is scheduled' : day.autoType === 'training' ? (day.workouts.length ? 'a session was logged' : 'a session is planned') : 'no session is logged or planned';

  return (
    <div className="screen">
      <div className="topbar"><h1>Activity</h1>
        <button className="btn sm" onClick={() => setSheet('plan')}><CalendarPlus size={16} /> Plan</button>
        <button className="btn primary sm" onClick={() => setSheet('add')}><Plus size={16} /> Session</button></div>
      <div className="stack">
        <DateStrip />

        {profile.athleteMode && (
          <div className="card">
            <div className="card-h" style={{ marginBottom: 10 }}><h2>Day type</h2><span className="badge accent">{day.dayType === 'competition' ? 'Competition day' : day.dayType === 'training' ? 'Training day' : 'Rest day'}</span></div>
            <Segmented<DayType | 'auto'> label="Day type" value={dayTypeValue} onChange={(v) => setDayType(date, v === 'auto' ? null : v)}
              options={[{ value: 'auto', label: 'Auto' }, { value: 'training', label: 'Training' }, { value: 'rest', label: 'Rest' }, { value: 'competition', label: 'Race' }]} />
            <div className="hint" style={{ marginTop: 8 }}>
              {dayTypeValue === 'auto' ? `Auto: ${autoLabel}. ` : 'Set by you. Choose Auto to detect it from your sessions. '}
              Targets: {hide ? '' : `${day.targets.kcal.toLocaleString()} kcal, `}{day.targets.carbs} g carbohydrate{profile.weightKg ? ` (${(day.targets.carbs / profile.weightKg).toFixed(1)} g/kg)` : ''}.
              {' '}Guidance for {guide.label.toLowerCase()}: {guide.min}–{guide.max} g/kg carbohydrate.
            </div>
          </div>
        )}

        {day.planned.length > 0 && (
          <section className="card flush" aria-label="Planned sessions">
            <div className="card-h" style={{ padding: '12px 14px 4px' }}><h2>Planned</h2></div>
            {day.planned.map((p) => (
              <div key={p.id} className="li" style={{ padding: 0 }}>
                <button className="li grow" onClick={() => setEditPlan(p)}>
                  <span className="ico" style={{ color: WORKOUT_META[p.type].color }}>{WORKOUT_META[p.type].icon(17)}</span>
                  <div className="grow" style={{ minWidth: 0 }}><div className="t">{WORKOUT_META[p.type].label} · {p.durationMin} min</div>
                    <div className="s">{p.time ?? 'Any time'} · {INTENSITY_LABEL[p.intensity]}{p.notes ? ` · ${p.notes}` : ''}</div></div>
                  {p.doneWorkoutId && <span className="badge good">Done</span>}
                </button>
                {!p.doneWorkoutId && date <= today && <button className="btn sm" style={{ marginRight: 10 }} onClick={() => setCompleting(p)} aria-label={`Log planned ${WORKOUT_META[p.type].label} as done`}><Check size={15} /> Done</button>}
              </div>
            ))}
          </section>
        )}

        <section className="card flush" aria-label="Sessions">
          <div className="card-h" style={{ padding: '12px 14px 4px' }}><h2>Sessions</h2><span className="faint num" style={{ fontSize: 13 }}>{day.workouts.length} · {Math.round(day.trainingMin)} min</span></div>
          {day.workouts.length === 0 ? (
            <Empty icon={<Dumbbell size={26} />} title={date > today ? 'Future date' : 'No sessions recorded'} body={date > today ? 'Plan a session for this day instead.' : 'Log a swim, run, ride, strength or team session, or sync a wearable. Missing sessions are shown as not recorded, not as zero effort.'}
              action={<button className="btn sm" onClick={() => setSheet(date > today ? 'plan' : 'add')}>{date > today ? 'Plan session' : 'Log session'}</button>} />
          ) : day.workouts.map((w) => {
            const pace = w.type === 'swim' ? swimPacePer100(w.distanceKm, w.durationMin) : undefined;
            const dist = w.distanceKm ? (w.type === 'swim' ? swimDist(w.distanceKm, u) : `${kmToDisplay(w.distanceKm, u).toFixed(1)} ${distUnit(u)}`) : null;
            return (
              <button key={w.id} className="li" onClick={() => setEditing(w)}>
                <span className="ico" style={{ color: WORKOUT_META[w.type].color }}>{WORKOUT_META[w.type].icon(17)}</span>
                <div className="grow" style={{ minWidth: 0 }}>
                  <div className="t">{WORKOUT_META[w.type].label} · {w.durationMin} min{w.kind === 'race' && <span className="badge" style={{ marginLeft: 6 }}><Trophy size={11} /> Race</span>}</div>
                  <div className="s">{formatTime(w.start)} · {INTENSITY_LABEL[w.intensity]}{w.rpe ? ` · RPE ${w.rpe}` : ''}{dist ? ` · ${dist}` : ''}{pace ? ` · ${formatPace(u === 'metric' ? pace : pace * 0.9144)}/100` : ''}{w.stroke ? ` · ${STROKE_LABEL[w.stroke]}` : ''}{w.pool ? ` · ${POOL_LABEL[w.pool]}` : ''}</div>
                </div>
                <div className="r" style={{ display: 'grid', justifyItems: 'end', gap: 2 }}>{!hide && <span className="num">{w.kcal} kcal</span>}<SourceBadge source={w.source} simulates={w.simulates} /></div>
              </button>
            );
          })}
        </section>

        {!hide && (
          <div className="card">
            <div className="card-h"><h2>Energy expenditure</h2><button className="btn ghost sm" onClick={() => setSheet('manual')}><PenLine size={15} /> Enter</button></div>
            <div className="grid3" style={{ gap: 8 }}>
              <div className="mini"><div className="k">Resting{date === today ? ' so far' : ''}</div><div className="v">{e.resting.toLocaleString()}</div><SourceBadge source={e.restingSource} /></div>
              <div className="mini"><div className="k">Activity</div><div className="v">{e.active !== null ? e.active.toLocaleString() : <span className="na">Not recorded</span>}</div>
                {e.active !== null && <SourceBadge source={e.activeSources.includes('demo') ? 'demo' : e.activeSources[0]} />}</div>
              <div className="mini"><div className="k">Total</div><div className="v" style={{ color: 'var(--energy)' }}>{e.total.toLocaleString()}</div><span className="faint" style={{ fontSize: 12 }}>kcal</span></div>
            </div>
            <div className="hint" style={{ marginTop: 8 }}>
              {e.restingSource === 'estimate' ? `Resting energy is estimated (${day.restingMethod === 'schofield' ? 'Schofield equation for ages 10–17' : day.restingMethod === 'mifflin' ? 'Mifflin-St Jeor equation' : 'reference values until you add your details'}). ` : ''}
              {date === today ? `Full-day estimate ${e.projected.toLocaleString()} kcal. ` : ''}Steps: {day.merged.steps ? Math.round(day.merged.steps.value).toLocaleString() : 'not recorded'}.
            </div>
          </div>
        )}

        {profile.athleteMode && (day.workouts.length > 0 || day.planned.length > 0) && (
          <div className="card">
            <div className="card-h"><h2>Fueling around training</h2></div>
            <div className="grid2">
              {([['Pre-workout', pre, 'pre_workout'], ['Post-workout', post, 'post_workout']] as const).map(([l, n, m]) => (
                <div key={l} className="mini">
                  <div className="k">{l}</div>
                  <div className="v">{n.carbs || n.protein ? <>{Math.round(n.carbs)}<small>g carbs</small></> : <span className="na">Not logged</span>}</div>
                  <div className="faint num" style={{ fontSize: 12 }}>Protein {Math.round(n.protein)} g</div>
                  <button className="btn sm block" style={{ marginTop: 8 }} onClick={() => { setMeal(m); setTab('add'); }}><Utensils size={14} /> Log</button>
                </div>
              ))}
            </div>
            <div className="hint" style={{ marginTop: 10 }}>General guidance: carbohydrate 1–4 h before hard sessions{profile.weightKg ? ` (about ${Math.round(profile.weightKg)}–${Math.round(profile.weightKg * 4)} g)` : ''}, and protein (about {profile.weightKg ? `${Math.round(profile.weightKg * 0.3)} g` : '0.3 g/kg'}) with carbohydrate after. Educational, not medical advice.</div>
          </div>
        )}

        <div className="card">
          <div className="card-h"><h2>Training volume</h2><span className="faint" style={{ fontSize: 13 }}>Last 7 days</span></div>
          <div className="grid3" style={{ gap: 8, marginBottom: 12 }}>
            <div className="mini"><div className="k">Time</div><div className="v">{(weekMin / 60).toFixed(1)}<small>h</small></div>
              <span className="faint" style={{ fontSize: 12 }}>{prevWeekMin ? `${weekMin >= prevWeekMin ? '+' : ''}${Math.round(((weekMin - prevWeekMin) / prevWeekMin) * 100)}% vs prior week` : 'No prior week'}</span></div>
            <div className="mini"><div className="k">Sessions</div><div className="v">{weekSessions}</div><span className="faint" style={{ fontSize: 12 }}>Load {Math.round(weekLoad)}</span></div>
            <div className="mini"><div className="k"><Waves size={13} />Swim</div><div className="v">{swimKmWeek ? swimDist(swimKmWeek, u) : <span className="na">None</span>}</div></div>
          </div>
          <BarChart stacked height={140} data={week.map((d) => {
            const v: Record<string, number> = {};
            for (const w of d.workouts) v[w.type] = (v[w.type] ?? 0) + w.durationMin;
            return { key: d.date, label: shortDow(d.date), values: v };
          })} series={WORKOUT_TYPES.filter((t) => week.some((d) => d.workouts.some((w) => w.type === t))).map((t: WorkoutType) => ({ key: t, label: WORKOUT_META[t].label, color: WORKOUT_META[t].color }))}
            format={(v) => `${Math.round(v)} min`} selected={date} onSelect={(k) => useStore.getState().setDate(k)} />
          <div className="divider" />
          <div className="eyebrow" style={{ marginBottom: 6 }}>Last 4 weeks</div>
          <div className="kv"><span>Training time</span><span>{(monthMin / 60).toFixed(1)} h</span></div>
          <div className="kv"><span>Frequency</span><span>{(monthWorkouts.length / 4).toFixed(1)} sessions/week · {daysWithSessions} training days</span></div>
          <div className="kv"><span>Swim distance</span><span>{swimKmMonth ? swimDist(swimKmMonth, u) : 'None recorded'}</span></div>
          {enoughForTrend && chronicWeekly > 0 ? (
            <div className="kv"><span>Load this week</span><span>{Math.round((weekLoad / chronicWeekly) * 100)}% of 4-week average</span></div>
          ) : <div className="hint" style={{ marginTop: 6 }}>Load trends appear after three weeks of logged sessions.</div>}
          <div className="hint" style={{ marginTop: 6 }}>Load = effort (RPE 1–10, or a typical value for the intensity) × minutes.</div>
        </div>

        <div className="card">
          <div className="card-h"><h2>Recovery trends</h2><span className="faint" style={{ fontSize: 13 }}>14 days</span></div>
          {days28.slice(14).some((d) => d.merged.hrv || d.merged.restingHr || d.merged.sleepMin) ? (
            <>
              <LineChart height={140} data={days28.slice(14).map((d) => ({ key: d.date, label: shortDow(d.date), values: { hrv: d.merged.hrv?.value, rhr: d.merged.restingHr?.value } }))}
                series={[{ key: 'hrv', label: 'HRV (ms)', color: 'var(--good)' }, { key: 'rhr', label: 'Resting HR (bpm)', color: 'var(--danger)' }]} />
              <div className="divider" />
              <BarChart height={110} data={days28.slice(14).map((d) => ({ key: d.date, label: shortDow(d.date), values: { sleep: d.merged.sleepMin ? d.merged.sleepMin.value / 60 : undefined } }))}
                series={[{ key: 'sleep', label: 'Sleep (h)', color: 'var(--protein)' }]} target={{ value: 8, label: '8 h' }} format={(v) => `${v.toFixed(1)} h`} />
              <div className="hint" style={{ marginTop: 6 }}>Gaps are days with no data, not zero.</div>
            </>
          ) : <div className="hint">HRV, resting heart rate and sleep appear here from a connected wearable or manual entry (Enter on the energy card).</div>}
        </div>

        {profile.athleteMode && (
          <div className="card">
            <div className="card-h"><h2>Training vs rest days</h2><span className="faint" style={{ fontSize: 13 }}>28 days</span></div>
            {tDays.length && rDays.length ? (
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }} className="num">
                  <thead><tr className="faint" style={{ fontSize: 12, textAlign: 'right' }}><th style={{ textAlign: 'left', fontWeight: 500 }}>Avg / day</th><th style={{ fontWeight: 500 }}>Training ({tDays.length})</th><th style={{ fontWeight: 500 }}>Rest ({rDays.length})</th></tr></thead>
                  <tbody>
                    {([
                      ...(hide ? [] : [
                        ['Energy in', (ds: DaySummary[]) => `${Math.round(avg(ds.map((d) => d.totals.kcal))).toLocaleString()}`],
                        ['Burned', (ds: DaySummary[]) => `${Math.round(avg(ds.map((d) => d.energy.total))).toLocaleString()}`],
                      ] as const),
                      ['Carbohydrate', (ds: DaySummary[]) => perKg(avg(ds.map((d) => d.totals.carbs)))],
                      ['Protein', (ds: DaySummary[]) => perKg(avg(ds.map((d) => d.totals.protein)))],
                      ['Water', (ds: DaySummary[]) => { const w = ds.filter((d) => d.waterMl > 0); return w.length ? formatVolume(avg(w.map((d) => d.waterMl)), u) : '–'; }],
                    ] as const).map(([l, f]) => (
                      <tr key={l} style={{ borderTop: '1px solid var(--line)' }}><td style={{ padding: '9px 0' }}>{l}</td><td style={{ textAlign: 'right' }}>{f(tDays)}</td><td style={{ textAlign: 'right' }}>{f(rDays)}</td></tr>
                    ))}
                  </tbody>
                </table>
                <div className="hint" style={{ marginTop: 6 }}>Completed days with food logged. Today is excluded.</div>
              </div>
            ) : <div className="hint">Log food on both training and rest days to compare how you fuel each.</div>}
          </div>
        )}

        <button className="card row" style={{ textAlign: 'left' }} onClick={() => push({ name: 'performance' })}>
          <span className="ico" style={{ width: 36, height: 36, borderRadius: 11, display: 'grid', placeItems: 'center', background: 'var(--accent-soft)', color: 'var(--accent)' }}><Trophy size={18} /></span>
          <div className="grow"><div style={{ fontWeight: 600 }}>Performance hub</div><div className="faint" style={{ fontSize: 13 }}>Competitions, weekly summary and sport-specific fueling</div></div>
          <ChevronRight size={18} className="faint" />
        </button>
        {date === today && !day.metrics.length && (
          <button className="btn block" onClick={() => push({ name: 'integrations' })}><Link2 size={16} /> Connect Apple Health or Garmin</button>
        )}
      </div>
      {sheet === 'add' && <WorkoutSheet date={date} onClose={() => setSheet(null)} />}
      {sheet === 'plan' && <PlannedSheet date={date} onClose={() => setSheet(null)} />}
      {sheet === 'manual' && <ManualDailySheet date={date} onClose={() => setSheet(null)} />}
      {editing && <WorkoutSheet date={date} workout={editing} onClose={() => setEditing(null)} />}
      {editPlan && <PlannedSheet date={date} plan={editPlan} onClose={() => setEditPlan(null)} />}
      {completing && <WorkoutSheet date={completing.date} plan={completing} onClose={() => setCompleting(null)} />}
    </div>
  );
}
