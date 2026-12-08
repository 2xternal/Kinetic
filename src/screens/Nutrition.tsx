import { useState } from 'react';
import { Plus, MoreHorizontal, Copy, BookmarkPlus, CalendarPlus, Apple, Coffee, Sandwich, Soup, Cookie, Zap, BatteryCharging, ChevronDown, Droplets, Undo2 } from 'lucide-react';
import { formatVolume } from '../lib/units';
import { isMinor } from '../lib/energy';
import type { FoodEntry, MealType } from '../types';

export const MEAL_ICON: Record<MealType, (s: number) => JSX.Element> = {
  breakfast: (s) => <Coffee size={s} />, lunch: (s) => <Sandwich size={s} />, dinner: (s) => <Soup size={s} />, snack: (s) => <Cookie size={s} />,
  pre_workout: (s) => <Zap size={s} />, post_workout: (s) => <BatteryCharging size={s} />,
};
import { useStore } from '../store/useStore';
import { useDay } from '../store/selectors';
import { useNav } from '../router';
import { MEAL_LABELS, MICROS, entriesByMeal, itemNutrients, round, totalsFor } from '../lib/nutrition';
import { addDays, formatDay, todayKey } from '../lib/dates';
import { DateStrip } from '../components/DateStrip';
import { Meter, Sheet, TextField, Empty } from '../components/ui';
import { useAddContext } from './food/addContext';
import { FoodDetailSheet } from './food/FoodDetailSheet';

export function Nutrition() {
  const date = useStore((s) => s.selectedDate);
  const profile = useStore((s) => s.profile);
  const { athleteMode, trackMicros } = profile;
  const { copyMeal, saveMeal, toast, settings, addWater, removeWater } = useStore();
  const hide = settings.hideCalories;
  const minor = isMinor(profile);
  const [collapsed, setCollapsed] = useState<Partial<Record<MealType, boolean>>>({});
  const day = useDay(date);
  const setTab = useNav((s) => s.setTab);
  const push = useNav((s) => s.push);
  const setMeal = useAddContext((s) => s.setMeal);
  const [edit, setEdit] = useState<FoodEntry | null>(null);
  const [menu, setMenu] = useState<MealType | null>(null);
  const [saveName, setSaveName] = useState('');
  const [saving, setSaving] = useState<MealType | null>(null);
  const [showMicros, setShowMicros] = useState(trackMicros);
  const groups = entriesByMeal(day.entries);
  const t = day.targets;
  const meals: MealType[] = athleteMode ? ['breakfast', 'pre_workout', 'lunch', 'post_workout', 'dinner', 'snack'] : ['breakfast', 'lunch', 'dinner', 'snack'];
  const visible = meals.filter((m) => !m.includes('workout') || groups[m].length > 0 || day.workouts.length > 0);
  const today = todayKey();

  const openAdd = (m: MealType) => { setMeal(m); setTab('add'); };

  return (
    <div className="screen">
      <div className="topbar"><h1>Nutrition</h1><button className="btn ghost sm" onClick={() => push({ name: 'foods' })}>My foods</button></div>
      <div className="stack">
        <DateStrip />
        <div className="card">
          {!hide && (
            <>
              <div className="row between" style={{ marginBottom: 10, alignItems: 'flex-end' }}>
                <div className="stat"><div className="l">Eaten</div><div className="v">{Math.round(day.totals.kcal).toLocaleString()}<small>/ {t.kcal.toLocaleString()} kcal</small></div></div>
                <div className="stat" style={{ textAlign: 'right' }}>
                  <div className="l" style={{ justifyContent: 'flex-end' }}>{day.totals.kcal < t.kcal ? (minor ? 'Still to fuel' : 'To target') : 'Target'}</div>
                  <div className="v">{day.totals.kcal < t.kcal ? <>{(t.kcal - Math.round(day.totals.kcal)).toLocaleString()}<small>kcal</small></> : <span style={{ fontSize: 16 }}>Reached</span>}</div>
                </div>
              </div>
              <Meter label="Energy eaten" value={day.totals.kcal} max={t.kcal} color="var(--brand)" />
            </>
          )}
          <div className="split3" style={{ marginTop: hide ? 0 : 14 }}>
            {([['Protein', day.totals.protein, t.protein, 'var(--protein)'], ['Carbs', day.totals.carbs, t.carbs, 'var(--carbs)'], ['Fat', day.totals.fat, t.fat, 'var(--fat)']] as const).map(([l, v, m, c]) => (
              <div key={l} className="stack" style={{ gap: 5 }}>
                <div style={{ fontSize: 13, fontWeight: 600 }} className="row"><i className="dot" style={{ background: c }} />{l}</div>
                <div className="num" style={{ fontWeight: 650 }}>{Math.round(v)}<span className="faint" style={{ fontWeight: 400, fontSize: 13 }}> / {m} g</span></div>
                <Meter label={`${l} eaten`} value={v} max={m} color={c} />
              </div>
            ))}
          </div>
          <div className="hint" style={{ marginTop: 10 }}>{day.dayType === 'rest' ? 'Rest-day targets.' : day.dayType === 'competition' ? 'Competition-day targets, with extra carbohydrate.' : 'Training-day targets, with extra carbohydrate for training.'} Estimates, not exact requirements.</div>
        </div>

        <section className="card" aria-label="Hydration">
          <div className="row between" style={{ marginBottom: 8 }}>
            <span className="row" style={{ gap: 8, fontWeight: 650 }}><Droplets size={17} color="var(--water)" />Hydration</span>
            <span className="num"><b>{formatVolume(day.waterMl, profile.units)}</b> <span className="faint">/ {formatVolume(t.waterMl, profile.units)}</span></span>
          </div>
          <Meter label="Water progress" value={day.waterMl} max={t.waterMl} color="var(--water)" />
          <div className="row" style={{ gap: 6, marginTop: 10 }}>
            {(profile.units === 'metric' ? [150, 250, 500, 750] : [118, 237, 473, 710]).map((ml) => (
              <button key={ml} className="btn sm grow" onClick={() => addWater(date, ml)} aria-label={`Add ${formatVolume(ml, profile.units)} of water`}>+{formatVolume(ml, profile.units)}</button>
            ))}
            {day.water.length > 0 && <button className="icon-btn" style={{ width: 34, height: 34 }} aria-label="Undo last water entry" onClick={() => removeWater(day.water[day.water.length - 1].id)}><Undo2 size={16} /></button>}
          </div>
          <div className="hint" style={{ marginTop: 8 }}>{day.water.length ? `${day.water.length} drink${day.water.length === 1 ? '' : 's'} logged. ` : ''}Target: 35 ml/kg plus about 500 ml per hour of training. Drinks logged as food are not counted here.</div>
        </section>

        {visible.map((m) => {
          const list = groups[m];
          const tot = totalsFor(list);
          return (
            <section key={m} className="card flush" aria-label={MEAL_LABELS[m]}>
              <div className="row" style={{ gap: 0, paddingRight: 6 }}>
                <button className="meal-h grow" aria-expanded={list.length ? !collapsed[m] : undefined} onClick={() => setCollapsed((c) => ({ ...c, [m]: !c[m] }))} disabled={!list.length}>
                  <span className="ico">{MEAL_ICON[m](17)}</span>
                  <div className="grow" style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 650, fontSize: 15.5 }}>{MEAL_LABELS[m]}</div>
                    <div className="faint num" style={{ fontSize: 12.5 }}>{list.length ? `${hide ? '' : `${Math.round(tot.kcal)} kcal · `}P ${Math.round(tot.protein)} · C ${Math.round(tot.carbs)} · F ${Math.round(tot.fat)} g` : 'Nothing logged'}<span className="sr-only">, {list.length} {list.length === 1 ? 'item' : 'items'}</span></div>
                  </div>
                  {list.length > 0 && <ChevronDown size={18} className="chev" />}
                </button>
                <button className="icon-btn" aria-label={`${MEAL_LABELS[m]} options`} onClick={() => setMenu(m)}><MoreHorizontal size={20} /></button>
                <button className="icon-btn" style={{ color: 'var(--accent)' }} aria-label={`Add to ${MEAL_LABELS[m]}`} onClick={() => openAdd(m)}><Plus size={22} /></button>
              </div>
              {list.length > 0 && !collapsed[m] && (tot.protein + tot.carbs + tot.fat > 0) && (
                <div className="macrobar" style={{ margin: '0 14px 6px' }} aria-hidden="true">
                  <i style={{ flex: tot.protein * 4, background: 'var(--protein)' }} /><i style={{ flex: tot.carbs * 4, background: 'var(--carbs)' }} /><i style={{ flex: tot.fat * 9, background: 'var(--fat)' }} />
                </div>
              )}
              {!collapsed[m] && list.map((e) => {
                const n = itemNutrients(e);
                return (
                  <button key={e.id} className="li" onClick={() => setEdit(e)}>
                    <div className="grow" style={{ minWidth: 0 }}>
                      <div className="t clamp">{e.food.name} {e.demo && <span className="badge demo">Simulated</span>}</div>
                      <div className="s">{e.servingGrams === 1 ? `${round(e.quantity)} g` : `${round(e.quantity, 2)} × ${e.servingLabel}`} · P {round(n.protein)} · C {round(n.carbs)} · F {round(n.fat)}</div>
                    </div>
                    <div className="r num">{hide ? `${round(n.carbs)} g C` : Math.round(n.kcal)}</div>
                  </button>
                );
              })}
            </section>
          );
        })}
        {day.entries.length === 0 && (
          <Empty icon={<Apple size={30} />} title={`No food logged ${date === today ? 'today' : 'on this day'}`} body="Tap + on a meal, or use the blue Add button below."
            action={date !== today ? undefined : <button className="btn sm" onClick={() => { const n = (['breakfast', 'lunch', 'dinner', 'snack'] as MealType[]).reduce((a, mm) => a + copyMeal(addDays(date, -1), mm, date), 0); toast(n ? `Copied ${n} items from yesterday` : 'Nothing logged yesterday'); }}>Copy yesterday</button>} />
        )}

        <div className="card">
          <div className="card-h"><h2>Nutrient breakdown</h2><button className="btn ghost sm" onClick={() => setShowMicros(!showMicros)}>{showMicros ? 'Hide' : 'Show'}</button></div>
          {showMicros ? (day.entries.length === 0 ? <div className="hint">Log food to see micronutrients.</div> : MICROS.map((m) => {
            const v = day.totals[m.key];
            // Only foods that report this nutrient contribute; say how many, so a partial total is never mistaken for a full one.
            const reported = day.entries.filter((e) => typeof e.food.per100[m.key] === 'number').length;
            return (
              <div key={m.key} style={{ padding: '6px 0' }}>
                <div className="row between" style={{ fontSize: 14, marginBottom: 4 }}><span>{m.label}</span>
                  <span className="num muted">{reported ? `${round(v ?? 0, m.unit === 'mg' ? 0 : 1)} ${m.unit}${m.dv ? ` / ${m.dv}` : ''}` : 'Not reported'}</span></div>
                {m.dv && reported > 0 && <Meter label={`${m.label} of daily value`} value={v ?? 0} max={m.dv} color={m.key === 'sodium' || m.key === 'satFat' ? 'var(--warn)' : 'var(--good)'} />}
                {reported > 0 && reported < day.entries.length && <div className="hint" style={{ fontSize: 12, marginTop: 2 }}>From {reported} of {day.entries.length} foods. The rest don’t report it, so the true total may be higher.</div>}
              </div>
            );
          })) : <div className="hint">Fiber, sodium, potassium, calcium, iron and vitamin C against FDA daily values. Shown only where foods report them.</div>}
        </div>
      </div>

      {edit && <FoodDetailSheet food={edit.food} meal={edit.meal} date={edit.date} entry={edit} onClose={() => setEdit(null)} />}
      {menu && (
        <Sheet title={MEAL_LABELS[menu]} onClose={() => setMenu(null)}>
          <div className="card flush">
            <button className="li" onClick={() => { const n = copyMeal(addDays(date, -1), menu, date); toast(n ? `Copied ${n} items from ${formatDay(addDays(date, -1))}` : 'Nothing to copy'); setMenu(null); }}>
              <span className="ico"><Copy size={16} /></span><span className="t">Copy from previous day</span>
            </button>
            {date !== today && (
              <button className="li" disabled={!groups[menu].length} onClick={() => { const n = copyMeal(date, menu, today); toast(`Copied ${n} items to today`); setMenu(null); }}>
                <span className="ico"><CalendarPlus size={16} /></span><span className="t">Copy to today</span>
              </button>
            )}
            <button className="li" disabled={!groups[menu].length} onClick={() => { setSaving(menu); setSaveName(`${MEAL_LABELS[menu]} ${formatDay(date)}`); setMenu(null); }}>
              <span className="ico"><BookmarkPlus size={16} /></span><span className="t">Save as meal</span>{!groups[menu].length && <span className="r faint" style={{ fontSize: 13 }}>Empty</span>}
            </button>
          </div>
        </Sheet>
      )}
      {saving && (
        <Sheet title="Save meal" onClose={() => setSaving(null)}>
          <form className="stack" onSubmit={(e) => { e.preventDefault(); if (!saveName.trim()) return; saveMeal(saveName.trim(), groups[saving].map(({ food, servingLabel, servingGrams, quantity }) => ({ food, servingLabel, servingGrams, quantity }))); setSaving(null); }}>
            <TextField label="Name" value={saveName} onChange={setSaveName} />
            <div className="hint">{groups[saving].length} items{hide ? '' : ` · ${Math.round(totalsFor(groups[saving]).kcal)} kcal`}</div>
            <button className="btn primary block" type="submit" disabled={!saveName.trim()}>Save</button>
          </form>
        </Sheet>
      )}
    </div>
  );
}
