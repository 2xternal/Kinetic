import { useMemo, useState } from 'react';
import { ManualDailySheet } from './activity/ManualDailySheet';
import { Droplets, Footprints, Flame, HeartPulse, Moon, BarChart3, Utensils, ChevronRight, Sparkles, AlertTriangle, CheckCircle2, Info, Plus, Undo2, Dumbbell } from 'lucide-react';
import { useStore } from '../store/useStore';
import { useDay, useDays } from '../store/selectors';
import { useNav } from '../router';
import { rangeKeys, shortDow, todayKey, formatTime } from '../lib/dates';
import { itemNutrients, MEAL_LABELS } from '../lib/nutrition';
import { formatVolume } from '../lib/units';
import { buildInsights } from '../lib/insights';
import { DateStrip } from '../components/DateStrip';
import { Ring } from '../components/Ring';
import { BarChart } from '../components/charts';
import { Meter, SourceBadge } from '../components/ui';
import { WORKOUT_META } from './activity/meta';
import { useAddContext } from './food/addContext';
import { defaultMealForTime } from '../lib/nutrition';

export function Home() {
  const { selectedDate: date, profile, addWater, removeWater, settings, entries, addEntries } = useStore();
  const day = useDay(date);
  const weekKeys = useMemo(() => rangeKeys(date, 7), [date]);
  const week = useDays(weekKeys);
  const { setTab, push } = useNav();
  const setMeal = useAddContext((s) => s.setMeal);
  const [manual, setManual] = useState(false);
  const t = day.targets;
  const e = day.energy;
  const isToday = date === todayKey();
  const insights = buildInsights(day, week, profile, isToday);
  const hour = new Date().getHours();
  const greet = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const lastWater = day.water[day.water.length - 1];
  const recentFoods = useMemo(() => {
    const seen = new Set<string>();
    return [...entries].sort((a, b) => b.createdAt - a.createdAt).filter((x) => !seen.has(x.food.id) && seen.add(x.food.id)).slice(0, 6);
  }, [entries]);

  const recent = [
    ...day.entries.map((x) => ({ kind: 'food' as const, id: x.id, ts: x.createdAt, x })),
    ...day.workouts.map((w) => ({ kind: 'workout' as const, id: w.id, ts: Date.parse(w.start), w })),
  ].sort((a, b) => b.ts - a.ts).slice(0, 5);

  return (
    <div className="screen">
      <div className="topbar">
        <div className="grow">
          <div className="sub">{greet}{profile.name ? `, ${profile.name}` : ''}</div>
          <h1>Today’s fuel</h1>
        </div>
        <button className="icon-btn filled" aria-label="Open analytics" onClick={() => push({ name: 'analytics' })}><BarChart3 size={20} /></button>
      </div>
      <div className="stack">
        <DateStrip />
        {(settings.demoMode || day.hasDemo) && (
          <div className="demo-banner" role="note"><Sparkles size={16} style={{ flexShrink: 0 }} /><span style={{ flex: 1, minWidth: 0 }}>Demo mode: wearable and sample data on this screen is simulated.</span>
            <button onClick={() => push({ name: 'privacy' })}>Manage</button></div>
        )}

        {/* Energy */}
        <section className="card" aria-label="Energy">
          <div className="row energy-top" style={{ gap: 16, alignItems: 'center' }}>
            <Ring size={128} stroke={13} value={day.totals.kcal} max={t.kcal} color="var(--accent)" label={`Calories ${Math.round(day.totals.kcal)} of ${t.kcal}`}>
              <div>
                <div className="num" style={{ font: '700 28px/1 var(--font-display)', letterSpacing: '-.02em' }}>{Math.round(day.totals.kcal).toLocaleString()}</div>
                <div className="faint" style={{ fontSize: 12, marginTop: 2 }}>of {t.kcal.toLocaleString()} kcal</div>
              </div>
            </Ring>
            <div className="grow stack energy-rows" style={{ gap: 10 }}>
              <EnergyRow label="Resting" value={e.resting} badge={<SourceBadge source={e.restingSource} />} />
              <EnergyRow label="Active" value={e.active} badge={e.activeSources.includes('demo') ? <SourceBadge source="demo" /> : e.activeSources.length ? <SourceBadge source={e.activeSources[0]} /> : null} />
              <div className="divider" style={{ margin: 0 }} />
              <EnergyRow label="Total burned" value={e.total} strong />
              <div className="row between" style={{ fontSize: 14 }}>
                <span className="muted">{isToday ? 'Balance so far' : 'Balance'}</span>
                <b className="num" style={{ whiteSpace: 'nowrap', color: e.balance >= 0 ? 'var(--good)' : 'var(--warn)' }}>{e.balance > 0 ? '+' : ''}{e.balance.toLocaleString()} kcal</b>
              </div>
            </div>
          </div>
          {t.basis === 'default' && <div className="hint" style={{ marginTop: 10 }}>Target uses a default. <button className="btn ghost sm" style={{ padding: 0, minHeight: 0 }} onClick={() => push({ name: 'personal' })}>Add your details</button> for a personalized one.</div>}
          {t.notes.filter((n) => n.startsWith('Under 18')).map((n) => <div key={n} className="hint" style={{ marginTop: 10 }}>{n}</div>)}
        </section>

        {/* Macros */}
        <section className="card" aria-label="Macronutrients">
          <div className="card-h"><h2>Macronutrients</h2><span className="badge accent">{day.dayType === 'training' ? 'Training day' : 'Rest day'}</span></div>
          <div className="grid3" style={{ justifyItems: 'center', textAlign: 'center' }}>
            {([['Protein', day.totals.protein, t.protein, 'var(--protein)'], ['Carbs', day.totals.carbs, t.carbs, 'var(--carbs)'], ['Fat', day.totals.fat, t.fat, 'var(--fat)']] as const).map(([l, v, m, c]) => (
              <div key={l} className="stack" style={{ gap: 8, justifyItems: 'center' }}>
                <Ring value={v} max={m} size={84} stroke={9} color={c} label={`${l} ${Math.round(v)} of ${m} grams`}>
                  <div><div className="num" style={{ font: '600 18px/1 var(--font-display)' }}>{Math.round(v)}</div><div className="faint" style={{ fontSize: 11 }}>/ {m} g</div></div>
                </Ring>
                <div style={{ fontSize: 13, fontWeight: 500 }}>{l}</div>
              </div>
            ))}
          </div>
        </section>

        {/* Quick log */}
        <section className="card" aria-label="Quick log">
          <div className="card-h"><h2>Quick log</h2><button className="btn ghost sm" onClick={() => { setMeal(defaultMealForTime()); setTab('add'); }}>Search</button></div>
          {recentFoods.length ? (
            <div className="chips">
              {recentFoods.map((x) => (
                <button key={x.id} className="chip" onClick={() => addEntries(date, defaultMealForTime(), [{ food: x.food, servingLabel: x.servingLabel, servingGrams: x.servingGrams, quantity: x.quantity }])}
                  aria-label={`Log ${x.food.name} again to ${MEAL_LABELS[defaultMealForTime()]}`}>
                  <Plus size={14} /> {x.food.name.split(',')[0]}
                </button>
              ))}
            </div>
          ) : <button className="btn primary block" onClick={() => setTab('add')}><Plus size={18} /> Log your first meal</button>}
        </section>

        {/* Water + steps */}
        <div className="grid2">
          <section className="card" aria-label="Water">
            <div className="row between" style={{ marginBottom: 8 }}><span className="eyebrow row" style={{ gap: 6 }}><Droplets size={15} color="var(--water)" />Water</span>
              {lastWater && <button className="icon-btn" style={{ width: 28, height: 28 }} aria-label="Undo last water entry" onClick={() => removeWater(lastWater.id)}><Undo2 size={15} /></button>}</div>
            <div className="stat"><div className="v">{formatVolume(day.waterMl, profile.units)}</div><div className="l faint">of {formatVolume(t.waterMl, profile.units)}</div></div>
            <div style={{ margin: '10px 0' }}><Meter label="Water progress" value={day.waterMl} max={t.waterMl} color="var(--water)" /></div>
            <div className="row" style={{ gap: 6 }}>
              {(profile.units === 'metric' ? [250, 500] : [237, 473]).map((ml) => (
                <button key={ml} className="btn sm grow" onClick={() => addWater(date, ml)} aria-label={`Add ${formatVolume(ml, profile.units)} of water`}>+{formatVolume(ml, profile.units)}</button>
              ))}
            </div>
          </section>
          <section className="card" aria-label="Steps">
            <div className="row between" style={{ marginBottom: 8 }}><span className="eyebrow row" style={{ gap: 6 }}><Footprints size={15} color="var(--accent)" />Steps</span>
              {day.merged.steps && <SourceBadge source={day.merged.steps.source} />}</div>
            <div className="stat"><div className="v">{day.merged.steps ? Math.round(day.merged.steps.value).toLocaleString() : '–'}</div><div className="l faint">of {t.steps.toLocaleString()}</div></div>
            <div style={{ margin: '10px 0' }}><Meter label="Steps progress" value={day.merged.steps?.value ?? 0} max={t.steps} /></div>
            <button className="btn sm block" onClick={() => setManual(true)}>{day.merged.steps ? 'Edit' : 'Add steps'}</button>
          </section>
        </div>

        {/* Training and recovery */}
        <section className="card" aria-label="Training and recovery">
          <div className="card-h"><h2>Training & recovery</h2><button className="btn ghost sm" onClick={() => setTab('activity')}>Activity <ChevronRight size={16} /></button></div>
          <div className="grid2" style={{ gridTemplateColumns: 'repeat(4, minmax(0,1fr))', gap: 8 }}>
            <Mini icon={<Dumbbell size={15} />} label="Sessions" value={String(day.workouts.length)} />
            <Mini icon={<Flame size={15} />} label="Minutes" value={String(Math.round(day.trainingMin))} />
            <Mini icon={<HeartPulse size={15} />} label="HRV" value={day.merged.hrv ? `${day.merged.hrv.value}` : '–'} unit={day.merged.hrv ? 'ms' : ''} />
            <Mini icon={<Moon size={15} />} label="Sleep" value={day.merged.sleepMin ? `${Math.floor(day.merged.sleepMin.value / 60)}:${String(day.merged.sleepMin.value % 60).padStart(2, '0')}` : '–'} unit={day.merged.sleepMin ? 'h' : ''} />
          </div>
          {day.merged.recovery && (
            <div style={{ marginTop: 14 }}>
              <div className="row between" style={{ fontSize: 14, marginBottom: 6 }}><span className="muted">Recovery</span><span className="row" style={{ gap: 6 }}><b className="num">{day.merged.recovery.value}%</b><SourceBadge source={day.merged.recovery.source} /></span></div>
              <Meter label="Recovery score" value={day.merged.recovery.value} max={100} color={day.merged.recovery.value >= 67 ? 'var(--good)' : day.merged.recovery.value >= 34 ? 'var(--fat)' : 'var(--danger)'} />
            </div>
          )}
          {!day.merged.hrv && !day.workouts.length && <div className="hint" style={{ marginTop: 10 }}>Connect a wearable or log a session to see training load and recovery.</div>}
        </section>

        {insights.length > 0 && (
          <section className="card stack" aria-label="Insights" style={{ gap: 14 }}>
            <div className="card-h" style={{ marginBottom: 0 }}><h2>Insights</h2></div>
            {insights.map((i) => (
              <div key={i.id} className="insight">
                <span className="ic" style={{ background: i.tone === 'positive' ? 'color-mix(in srgb, var(--good) 15%, transparent)' : i.tone === 'attention' ? 'color-mix(in srgb, var(--warn) 15%, transparent)' : 'var(--accent-soft)', color: i.tone === 'positive' ? 'var(--good)' : i.tone === 'attention' ? 'var(--warn)' : 'var(--accent)' }}>
                  {i.tone === 'positive' ? <CheckCircle2 size={16} /> : i.tone === 'attention' ? <AlertTriangle size={16} /> : <Info size={16} />}
                </span>
                <div><b>{i.title}</b><p>{i.body}</p></div>
              </div>
            ))}
            <div className="hint">General guidance from your logged data, not medical advice.</div>
          </section>
        )}

        {/* Weekly trend */}
        <section className="card" aria-label="Weekly trend">
          <div className="card-h"><h2>Last 7 days</h2><button className="btn ghost sm" onClick={() => push({ name: 'analytics' })}>Analytics <ChevronRight size={16} /></button></div>
          <BarChart height={150} data={week.map((d) => ({ key: d.date, label: shortDow(d.date), values: { in: d.totals.kcal || undefined, out: d.energy.total || undefined } }))}
            series={[{ key: 'in', label: 'Eaten', color: 'var(--accent)' }, { key: 'out', label: 'Burned', color: 'var(--energy)' }]}
            selected={date} onSelect={(k) => useStore.getState().setDate(k)} format={(v) => `${Math.round(v).toLocaleString()} kcal`} />
        </section>

        {/* Recent */}
        <section className="card flush" aria-label="Recent">
          <div className="card-h" style={{ padding: '14px 16px 0' }}><h2>Recent meals & workouts</h2></div>
          {recent.length === 0 && <div className="hint" style={{ padding: 16 }}>Nothing recorded on this day yet.</div>}
          {recent.map((r) => r.kind === 'food' ? (
            <button key={r.id} className="li" onClick={() => setTab('nutrition')}>
              <span className="ico" style={{ color: 'var(--carbs)' }}><Utensils size={16} /></span>
              <div className="grow" style={{ minWidth: 0 }}><div className="t">{r.x.food.name}</div><div className="s">{MEAL_LABELS[r.x.meal]}{r.x.demo ? ' · Simulated' : ''}</div></div>
              <span className="r num">{Math.round(itemNutrients(r.x).kcal)} kcal</span>
            </button>
          ) : (
            <button key={r.id} className="li" onClick={() => setTab('activity')}>
              <span className="ico" style={{ color: WORKOUT_META[r.w.type].color }}>{WORKOUT_META[r.w.type].icon(16)}</span>
              <div className="grow" style={{ minWidth: 0 }}><div className="t">{WORKOUT_META[r.w.type].label} · {r.w.durationMin} min</div><div className="s">{formatTime(r.w.start)} · {r.w.source === 'demo' ? 'Simulated' : r.w.source === 'manual' ? 'Manual' : r.w.source === 'garmin' ? 'Garmin' : 'Apple Health'}</div></div>
              <span className="r num">{r.w.kcal} kcal</span>
            </button>
          ))}
        </section>
      </div>
      {manual && <ManualDailySheet date={date} onClose={() => setManual(false)} />}
    </div>
  );
}

function EnergyRow({ label, value, badge, strong }: { label: string; value: number; badge?: React.ReactNode; strong?: boolean }) {
  return (
    <div className="row between" style={{ fontSize: 14, gap: 6 }}>
      <span className="muted row energy-label" style={{ gap: 6, overflow: 'hidden' }}>{label}{badge}</span>
      <span className="num" style={{ fontWeight: strong ? 700 : 500, flexShrink: 0 }}>{value.toLocaleString()}</span>
    </div>
  );
}

function Mini({ icon, label, value, unit }: { icon: React.ReactNode; label: string; value: string; unit?: string }) {
  return (
    <div style={{ background: 'var(--card-2)', borderRadius: 12, padding: '10px 10px' }}>
      <div className="faint row" style={{ gap: 4, fontSize: 12 }}>{icon}{label}</div>
      <div className="num" style={{ font: '600 18px/1.3 var(--font-display)' }}>{value}<span className="faint" style={{ fontSize: 11, fontWeight: 500 }}> {unit}</span></div>
    </div>
  );
}
