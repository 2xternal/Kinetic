import { useMemo, useState } from 'react';
import { ManualDailySheet } from './activity/ManualDailySheet';
import {
  Droplets, Footprints, HeartPulse, Moon, BarChart3, Utensils, ChevronRight, Sparkles, AlertTriangle, CheckCircle2, Info, Plus, Undo2,
  CalendarClock, Trophy, SlidersHorizontal, Activity as ActivityIcon, Gauge, Apple,
} from 'lucide-react';
import { useStore } from '../store/useStore';
import { useDay, useDays } from '../store/selectors';
import { useNav } from '../router';
import { rangeKeys, shortDow, todayKey, formatTime, formatDay, addDays, fromKey } from '../lib/dates';
import { itemNutrients, MEAL_LABELS, defaultMealForTime } from '../lib/nutrition';
import { formatVolume } from '../lib/units';
import { buildInsights } from '../lib/insights';
import { isMinor, workoutLoad } from '../lib/energy';
import { DateStrip } from '../components/DateStrip';
import { Ring, RingStack } from '../components/Ring';
import { BarChart } from '../components/charts';
import { Meter, SourceBadge } from '../components/ui';
import { WORKOUT_META, INTENSITY_LABEL } from './activity/meta';
import { useAddContext } from './food/addContext';
import type { DashboardCardId } from '../types';
import { BrandMark } from '../components/Brand';

export const DASHBOARD_LABELS: Record<DashboardCardId, string> = {
  energy: 'Fuel & energy', macros: 'Macronutrients', quicklog: 'Quick log', daily: 'Hydration & steps', training: 'Today’s training',
  upcoming: 'Upcoming sessions & competitions', recovery: 'Recovery & sleep', insights: 'Insights', week: 'Last 7 days', recent: 'Recent meals & activities',
};

const fmtMin = (m: number) => (m >= 60 ? `${Math.floor(m / 60)} h ${m % 60 ? `${m % 60} min` : ''}`.trim() : `${m} min`);
export const daysUntil = (key: string, from = todayKey()) => Math.round((fromKey(key).getTime() - fromKey(from).getTime()) / 86400000);

export function Home() {
  const { selectedDate: date, profile, addWater, removeWater, settings, entries, addEntries, workouts, planned, competitions } = useStore();
  const day = useDay(date);
  const weekKeys = useMemo(() => rangeKeys(date, 7), [date]);
  const week = useDays(weekKeys);
  const { setTab, push } = useNav();
  const setMeal = useAddContext((s) => s.setMeal);
  const [manual, setManual] = useState(false);
  const t = day.targets;
  const e = day.energy;
  const today = todayKey();
  const isToday = date === today;
  const minor = isMinor(profile);
  const hide = settings.hideCalories;
  const insights = buildInsights(day, week, profile, isToday);
  const hour = new Date().getHours();
  const greet = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const lastWater = day.water[day.water.length - 1];
  const recentFoods = useMemo(() => {
    const seen = new Set<string>();
    return [...entries].sort((a, b) => b.createdAt - a.createdAt).filter((x) => !seen.has(x.food.id) && seen.add(x.food.id)).slice(0, 8);
  }, [entries]);
  const upcoming = useMemo(() => planned.filter((p) => !p.doneWorkoutId && p.date >= today && p.date <= addDays(today, 7))
    .sort((a, b) => `${a.date}${a.time ?? ''}`.localeCompare(`${b.date}${b.time ?? ''}`)).slice(0, 4), [planned, today]);
  const nextComp = useMemo(() => competitions.filter((c) => c.date >= today).sort((a, b) => a.date.localeCompare(b.date))[0], [competitions, today]);
  const isNew = entries.length === 0 && workouts.length === 0 && planned.length === 0;
  const pendingToday = day.planned.filter((p) => !p.doneWorkoutId);

  const recent = [
    ...day.entries.map((x) => ({ kind: 'food' as const, id: x.id, ts: x.createdAt, x })),
    ...day.workouts.map((w) => ({ kind: 'workout' as const, id: w.id, ts: Date.parse(w.start), w })),
  ].sort((a, b) => b.ts - a.ts).slice(0, 5);

  const dayLabel = day.dayType === 'competition' ? 'Competition day' : day.dayType === 'training' ? 'Training day' : 'Rest day';
  const pctFuel = Math.round((day.totals.kcal / Math.max(1, t.kcal)) * 100);

  const cards: Record<DashboardCardId, JSX.Element | null> = {
    energy: (
      <section className="card span2" aria-label="Fuel and energy" key="energy">
        <div className="card-h"><h2>{isToday ? 'Today’s fuel' : `Fuel · ${formatDay(date)}`}</h2><span className="badge accent">{dayLabel}</span></div>
        <div className="energy-grid energy-top">
          {hide ? (
            <RingStack size={140} stroke={11} gap={3} rings={[
              { value: day.totals.protein, max: t.protein, color: 'var(--protein)', label: 'Protein' },
              { value: day.totals.carbs, max: t.carbs, color: 'var(--carbs)', label: 'Carbohydrate' },
              { value: day.totals.fat, max: t.fat, color: 'var(--fat)', label: 'Fat' },
            ]}><div className="faint" style={{ fontSize: 12, fontWeight: 600 }}>Fuel</div></RingStack>
          ) : (
            <Ring size={140} stroke={13} value={day.totals.kcal} max={t.kcal} color="var(--brand)" label={`Eaten ${Math.round(day.totals.kcal)} of ${t.kcal} kilocalories`}>
              <div>
                <div className="num" style={{ font: '750 30px/1 var(--font-display)', letterSpacing: '-.03em' }}>{Math.round(day.totals.kcal).toLocaleString()}</div>
                <div className="faint" style={{ fontSize: 12, marginTop: 3 }}>of {t.kcal.toLocaleString()} kcal</div>
              </div>
            </Ring>
          )}
          <div className="stack energy-rows" style={{ gap: 6 }}>
            {hide ? (
              <>
                {([['Protein', day.totals.protein, t.protein, 'var(--protein)'], ['Carbohydrate', day.totals.carbs, t.carbs, 'var(--carbs)'], ['Fat', day.totals.fat, t.fat, 'var(--fat)']] as const).map(([l, v, m, c]) => (
                  <div className="erow" key={l}><span><i className="dot" style={{ background: c }} />{l}</span><b>{Math.round(v)} <span className="faint" style={{ fontWeight: 500 }}>/ {m} g</span></b></div>
                ))}
                <div className="hint">Calorie numbers are hidden. Change this in Nutrition & performance settings.</div>
              </>
            ) : (
              <>
                <div className="eyebrow">{isToday ? 'Burned so far' : 'Burned'}</div>
                <div className="erow"><span>Resting <SourceBadge source={e.restingSource} /></span><b>{e.resting.toLocaleString()}</b></div>
                <div className="erow"><span>Activity {e.active !== null && <SourceBadge source={e.activeSources.includes('demo') ? 'demo' : e.activeSources[0]} />}</span>
                  {e.active !== null ? <b>{e.active.toLocaleString()}</b> : <span className="na">Not recorded</span>}</div>
                <div className="divider" style={{ margin: '2px 0' }} />
                <div className="erow total"><span>Total</span><b>{e.total.toLocaleString()} kcal</b></div>
                {minor ? (
                  <div className="erow"><span>Fueled</span><b>{pctFuel}% <span className="faint" style={{ fontWeight: 500 }}>of needs</span></b></div>
                ) : e.balance !== null ? (
                  <div className="erow"><span>{isToday ? 'Balance so far' : 'Balance'}</span><b>{e.balance > 0 ? '+' : ''}{e.balance.toLocaleString()} kcal</b></div>
                ) : (
                  <div className="erow"><span>Balance</span><span className="na">Log food to see</span></div>
                )}
              </>
            )}
          </div>
        </div>
        {!hide && isToday && (
          <div className="hint" style={{ marginTop: 10 }}>
            Full-day estimate {e.projected.toLocaleString()} kcal: {e.restingSource === 'estimate' ? 'estimated resting energy for the whole day' : 'resting energy'} plus activity recorded so far.
            {e.restingSource === 'estimate' && ` Resting so far covers ${Math.round(e.elapsed * 100)}% of the day.`}
          </div>
        )}
        {t.basis === 'default' && <div className="hint" style={{ marginTop: 8 }}>Targets use defaults. <button className="btn ghost sm" style={{ padding: 0, minHeight: 0 }} onClick={() => push({ name: 'personal' })}>Add your details</button> for personal estimates.</div>}
        {minor && <div className="hint" style={{ marginTop: 8 }}>Estimates for growing athletes, with no deficit. Not medical advice.</div>}
      </section>
    ),
    macros: (
      <section className="card" aria-label="Macronutrients" key="macros">
        <div className="card-h"><h2>Macronutrients</h2><button className="btn ghost sm" onClick={() => setTab('nutrition')}>Details <ChevronRight size={15} /></button></div>
        <div className="split3">
          {([['Protein', day.totals.protein, t.protein, 'var(--protein)'], ['Carbs', day.totals.carbs, t.carbs, 'var(--carbs)'], ['Fat', day.totals.fat, t.fat, 'var(--fat)']] as const).map(([l, v, m, c]) => {
            const left = Math.round(m - v);
            return (
              <div key={l} className="macro-cell">
                <Ring value={v} max={m} size={78} stroke={8} color={c} label={`${l} ${Math.round(v)} of ${m} grams`}>
                  <div><div className="num" style={{ font: '650 18px/1 var(--font-display)' }}>{Math.round(v)}</div><div className="faint" style={{ fontSize: 11 }}>/ {m} g</div></div>
                </Ring>
                <div className="lbl"><i className="dot" style={{ background: c }} />{l}</div>
                <div className="sub">{left > 0 ? `${left} g to go` : 'Target reached'}</div>
              </div>
            );
          })}
        </div>
      </section>
    ),
    quicklog: (
      <section className="card" aria-label="Quick log" key="quicklog">
        <div className="card-h"><h2>Quick log</h2><button className="btn ghost sm" onClick={() => { setMeal(defaultMealForTime()); setTab('add'); }}>Search</button></div>
        {recentFoods.length ? (
          <div className="chips">
            {recentFoods.map((x) => (
              <button key={x.id} className="chip" onClick={() => addEntries(date, defaultMealForTime(), [{ food: x.food, servingLabel: x.servingLabel, servingGrams: x.servingGrams, quantity: x.quantity }])}
                aria-label={`Log ${x.food.name} again to ${MEAL_LABELS[defaultMealForTime()]}`} title={x.food.name}>
                <Plus size={14} /> {x.food.name.split(',')[0]}
              </button>
            ))}
          </div>
        ) : <button className="btn primary block" onClick={() => setTab('add')}><Plus size={18} /> Log your first meal</button>}
      </section>
    ),
    daily: (
      <div className="grid2" key="daily">
        <section className="card" aria-label="Water">
          <div className="row between" style={{ marginBottom: 6 }}><span className="eyebrow row" style={{ gap: 6 }}><Droplets size={15} color="var(--water)" />Water</span>
            {lastWater && <button className="icon-btn" style={{ width: 28, height: 28 }} aria-label="Undo last water entry" onClick={() => removeWater(lastWater.id)}><Undo2 size={15} /></button>}</div>
          <div className="stat"><div className="v">{day.waterMl ? formatVolume(day.waterMl, profile.units) : <span className="na">None logged</span>}</div><div className="l faint">of {formatVolume(t.waterMl, profile.units)}</div></div>
          <div style={{ margin: '8px 0' }}><Meter label="Water progress" value={day.waterMl} max={t.waterMl} color="var(--water)" /></div>
          <div className="row" style={{ gap: 6 }}>
            {(profile.units === 'metric' ? [250, 500] : [237, 473]).map((ml) => (
              <button key={ml} className="btn sm grow" onClick={() => addWater(date, ml)} aria-label={`Add ${formatVolume(ml, profile.units)} of water`}>+{formatVolume(ml, profile.units)}</button>
            ))}
          </div>
        </section>
        <section className="card" aria-label="Steps">
          <div className="row between" style={{ marginBottom: 6 }}><span className="eyebrow row" style={{ gap: 6 }}><Footprints size={15} color="var(--accent)" />Steps</span>
            {day.merged.steps && <SourceBadge source={day.merged.steps.source} />}</div>
          <div className="stat"><div className="v">{day.merged.steps ? Math.round(day.merged.steps.value).toLocaleString() : <span className="na">Not recorded</span>}</div><div className="l faint">goal {t.steps.toLocaleString()}</div></div>
          <div style={{ margin: '8px 0' }}><Meter label="Steps progress" value={day.merged.steps?.value ?? 0} max={t.steps} /></div>
          <button className="btn sm block" onClick={() => setManual(true)}>{day.merged.steps ? 'Edit' : 'Add steps'}</button>
        </section>
      </div>
    ),
    training: (
      <section className="card" aria-label="Today’s training" key="training">
        <div className="card-h"><h2>Training</h2><button className="btn ghost sm" onClick={() => setTab('activity')}>Activity <ChevronRight size={15} /></button></div>
        <div className="grid3" style={{ gap: 8 }}>
          <div className="mini"><div className="k"><ActivityIcon size={13} />Sessions</div><div className="v">{day.workouts.length}</div></div>
          <div className="mini"><div className="k"><CalendarClock size={13} />Time</div><div className="v">{day.trainingMin ? fmtMin(Math.round(day.trainingMin)) : <span className="na">0 min</span>}</div></div>
          <div className="mini"><div className="k"><Gauge size={13} />Load</div><div className="v">{day.workouts.length ? Math.round(day.workouts.reduce((a, w) => a + workoutLoad(w), 0)) : <span className="na">–</span>}</div></div>
        </div>
        {pendingToday.length > 0 && (
          <div className="hint" style={{ marginTop: 10 }}>Still planned: {pendingToday.map((p) => `${WORKOUT_META[p.type].label} ${p.time ?? ''} (${p.durationMin} min)`).join(', ')}. Targets already include it.</div>
        )}
        {!day.workouts.length && !pendingToday.length && <div className="hint" style={{ marginTop: 10 }}>{isToday ? 'No session logged or planned today.' : 'No sessions on this day.'}</div>}
      </section>
    ),
    upcoming: (upcoming.length || nextComp) ? (
      <section className="card flush" aria-label="Upcoming" key="upcoming">
        <div className="card-h" style={{ padding: '12px 14px 4px' }}><h2>Upcoming</h2><button className="btn ghost sm" onClick={() => push({ name: 'performance' })}>Plan <ChevronRight size={15} /></button></div>
        {nextComp && (
          <button className="li" onClick={() => push({ name: 'performance' })}>
            <span className="ico" style={{ color: 'var(--fat)' }}><Trophy size={16} /></span>
            <div className="grow" style={{ minWidth: 0 }}><div className="t">{nextComp.name}</div><div className="s">{formatDay(nextComp.date)}{nextComp.location ? ` · ${nextComp.location}` : ''}</div></div>
            <span className="r"><b className="num">{daysUntil(nextComp.date) === 0 ? 'Today' : `${daysUntil(nextComp.date)} d`}</b></span>
          </button>
        )}
        {upcoming.map((p) => (
          <button key={p.id} className="li" onClick={() => setTab('activity')}>
            <span className="ico" style={{ color: WORKOUT_META[p.type].color }}>{WORKOUT_META[p.type].icon(16)}</span>
            <div className="grow" style={{ minWidth: 0 }}><div className="t">{WORKOUT_META[p.type].label} · {p.durationMin} min</div><div className="s">{formatDay(p.date)}{p.time ? ` · ${p.time}` : ''} · {INTENSITY_LABEL[p.intensity]} · Planned</div></div>
          </button>
        ))}
      </section>
    ) : (
      <section className="card row between" aria-label="Upcoming" key="upcoming">
        <div><div style={{ fontWeight: 600 }}>Nothing planned</div><div className="faint" style={{ fontSize: 13 }}>Plan sessions and competitions to get fueling guidance in advance.</div></div>
        <button className="btn sm" onClick={() => push({ name: 'performance' })}>Plan</button>
      </section>
    ),
    recovery: (day.merged.hrv || day.merged.sleepMin || day.merged.restingHr || day.merged.recovery) ? (
      <section className="card" aria-label="Recovery and sleep" key="recovery">
        <div className="card-h"><h2>Recovery & sleep</h2>{(day.merged.sleepMin ?? day.merged.hrv)?.source && <SourceBadge source={(day.merged.sleepMin ?? day.merged.hrv)!.source} />}</div>
        <div className="grid3" style={{ gap: 8 }}>
          <div className="mini"><div className="k"><Moon size={13} />Sleep</div><div className="v">{day.merged.sleepMin ? `${Math.floor(day.merged.sleepMin.value / 60)}:${String(day.merged.sleepMin.value % 60).padStart(2, '0')}` : <span className="na">–</span>}<small>{day.merged.sleepMin ? 'h' : ''}</small></div></div>
          <div className="mini"><div className="k"><HeartPulse size={13} />HRV</div><div className="v">{day.merged.hrv ? day.merged.hrv.value : <span className="na">–</span>}<small>{day.merged.hrv ? 'ms' : ''}</small></div></div>
          <div className="mini"><div className="k"><HeartPulse size={13} />Rest HR</div><div className="v">{day.merged.restingHr ? day.merged.restingHr.value : <span className="na">–</span>}<small>{day.merged.restingHr ? 'bpm' : ''}</small></div></div>
        </div>
        {day.merged.recovery && (
          <div style={{ marginTop: 12 }}>
            <div className="row between" style={{ fontSize: 14, marginBottom: 6 }}><span className="muted">Recovery score</span><b className="num">{day.merged.recovery.value}%</b></div>
            <Meter label="Recovery score" value={day.merged.recovery.value} max={100} color={day.merged.recovery.value >= 67 ? 'var(--good)' : day.merged.recovery.value >= 34 ? 'var(--fat)' : 'var(--danger)'} />
          </div>
        )}
      </section>
    ) : null,
    insights: insights.length ? (
      <section className="card stack" aria-label="Insights" style={{ gap: 12 }} key="insights">
        <div className="card-h" style={{ marginBottom: 0 }}><h2>Insights</h2></div>
        {insights.map((i) => (
          <div key={i.id} className="insight">
            <span className="ic" style={{ background: i.tone === 'positive' ? 'color-mix(in srgb, var(--good) 15%, transparent)' : i.tone === 'attention' ? 'color-mix(in srgb, var(--warn) 15%, transparent)' : 'var(--accent-soft)', color: i.tone === 'positive' ? 'var(--good)' : i.tone === 'attention' ? 'var(--warn)' : 'var(--accent)' }}>
              {i.tone === 'positive' ? <CheckCircle2 size={16} /> : i.tone === 'attention' ? <AlertTriangle size={16} /> : <Info size={16} />}
            </span>
            <div><b>{i.title}</b><p>{i.body}</p></div>
          </div>
        ))}
        <div className="hint">General education based on your logged data, not medical advice.</div>
      </section>
    ) : null,
    week: (
      <section className="card span2" aria-label="Last 7 days" key="week">
        <div className="card-h"><h2>Last 7 days</h2><button className="btn ghost sm" onClick={() => push({ name: 'analytics' })}>Analytics <ChevronRight size={15} /></button></div>
        {hide ? (
          <BarChart height={140} data={week.map((d) => ({ key: d.date, label: shortDow(d.date), values: d.entries.length ? { p: d.totals.protein, c: d.totals.carbs } : {} }))}
            series={[{ key: 'p', label: 'Protein (g)', color: 'var(--protein)' }, { key: 'c', label: 'Carbohydrate (g)', color: 'var(--carbs)' }]}
            selected={date} onSelect={(k) => useStore.getState().setDate(k)} format={(v) => `${Math.round(v)} g`} />
        ) : (
          <BarChart height={140} data={week.map((d) => ({ key: d.date, label: shortDow(d.date), values: { in: d.entries.length ? d.totals.kcal : undefined, out: d.energy.total || undefined } }))}
            series={[{ key: 'in', label: 'Eaten', color: 'var(--brand)' }, { key: 'out', label: 'Burned', color: 'var(--energy)' }]}
            selected={date} onSelect={(k) => useStore.getState().setDate(k)} format={(v) => `${Math.round(v).toLocaleString()} kcal`} />
        )}
        <div className="hint" style={{ marginTop: 6 }}>Days without a bar have no food logged. Today’s values are so far.</div>
      </section>
    ),
    recent: (
      <section className="card flush span2" aria-label="Recent" key="recent">
        <div className="card-h" style={{ padding: '12px 14px 0' }}><h2>Recent meals & activities</h2></div>
        {recent.length === 0 && <div className="hint" style={{ padding: 14 }}>Nothing recorded on this day yet.</div>}
        {recent.map((r) => r.kind === 'food' ? (
          <button key={r.id} className="li" onClick={() => setTab('nutrition')}>
            <span className="ico" style={{ color: 'var(--accent)' }}><Utensils size={16} /></span>
            <div className="grow" style={{ minWidth: 0 }}><div className="t">{r.x.food.name}</div><div className="s">{MEAL_LABELS[r.x.meal]}{r.x.demo ? ' · Simulated' : ''}</div></div>
            {!hide && <span className="r num">{Math.round(itemNutrients(r.x).kcal)} kcal</span>}
          </button>
        ) : (
          <button key={r.id} className="li" onClick={() => setTab('activity')}>
            <span className="ico" style={{ color: WORKOUT_META[r.w.type].color }}>{WORKOUT_META[r.w.type].icon(16)}</span>
            <div className="grow" style={{ minWidth: 0 }}><div className="t">{WORKOUT_META[r.w.type].label} · {r.w.durationMin} min</div><div className="s">{formatTime(r.w.start)} · {r.w.source === 'demo' ? 'Simulated' : r.w.source === 'manual' ? 'Manual' : r.w.source === 'garmin' ? 'Garmin' : 'Apple Health'}</div></div>
            {!hide && <span className="r num">{r.w.kcal} kcal</span>}
          </button>
        ))}
      </section>
    ),
  };

  return (
    <div className="screen">
      <div className="topbar">
        <div className="grow">
          <div className="sub">{greet}{profile.name ? `, ${profile.name}` : ''}</div>
          <h1 className="brand-title"><BrandMark size={26} /> Kinetic</h1>
        </div>
        <button className="icon-btn filled" aria-label="Open analytics" onClick={() => push({ name: 'analytics' })}><BarChart3 size={20} /></button>
      </div>
      <div className="stack">
        <DateStrip />
        {(settings.demoMode || day.hasDemo) && (
          <div className="demo-banner" role="note"><Sparkles size={16} style={{ flexShrink: 0 }} /><span style={{ flex: 1, minWidth: 0 }}>Demo mode: wearable and sample data on this screen is simulated.</span>
            <button onClick={() => push({ name: 'privacy' })}>Manage</button></div>
        )}
        {day.competition && (
          <button className="card row" style={{ textAlign: 'left', borderColor: 'color-mix(in srgb, var(--fat) 45%, transparent)' }} onClick={() => push({ name: 'performance' })}>
            <span className="ico" style={{ width: 38, height: 38, borderRadius: 12, display: 'grid', placeItems: 'center', background: 'color-mix(in srgb, var(--fat) 16%, transparent)', color: 'var(--fat)' }}><Trophy size={19} /></span>
            <div className="grow"><div style={{ fontWeight: 650 }}>Competition day: {day.competition.name}</div><div className="faint" style={{ fontSize: 13 }}>Open your meal and hydration plan</div></div>
            <ChevronRight size={18} className="faint" />
          </button>
        )}
        {isNew && isToday && (
          <section className="card welcome" aria-label="Get started">
            <div style={{ font: '650 17px/1.3 var(--font-display)' }}>Welcome to Kinetic</div>
            <div className="muted" style={{ fontSize: 14 }}>Fuel your performance. Train smarter. Recover better. Three steps to get going:</div>
            <ol>
              <li><button className="btn sm block" onClick={() => setTab('add')}><Apple size={15} /> Log your first meal</button></li>
              <li><button className="btn sm block" onClick={() => setTab('activity')}><ActivityIcon size={15} /> Log or plan a training session</button></li>
              <li><button className="btn sm block" onClick={() => push({ name: 'personal' })}><Info size={15} /> Check your details for accurate estimates</button></li>
            </ol>
          </section>
        )}
        <div className="home-grid stack">
          {settings.dashboard.filter((c) => c.visible).map((c) => cards[c.id])}
        </div>
        <button className="btn ghost sm" style={{ justifySelf: 'center' }} onClick={() => push({ name: 'dashboard' })}><SlidersHorizontal size={15} /> Customize dashboard</button>
      </div>
      {manual && <ManualDailySheet date={date} onClose={() => setManual(false)} />}
    </div>
  );
}
