import { useState } from 'react';
import { Plus, MoreHorizontal, Copy, BookmarkPlus, CalendarPlus, Apple } from 'lucide-react';
import type { FoodEntry, MealType } from '../types';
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
  const { athleteMode, trackMicros } = useStore((s) => s.profile);
  const { copyMeal, saveMeal, toast } = useStore();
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
          <div className="row between" style={{ marginBottom: 12 }}>
            <div className="stat"><div className="l">Eaten</div><div className="v">{Math.round(day.totals.kcal).toLocaleString()}<small>/ {t.kcal.toLocaleString()} kcal</small></div></div>
            <div className="stat" style={{ textAlign: 'right' }}><div className="l" style={{ justifyContent: 'flex-end' }}>{day.totals.kcal <= t.kcal ? 'Remaining' : 'Over'}</div><div className="v">{Math.abs(t.kcal - Math.round(day.totals.kcal)).toLocaleString()}<small>kcal</small></div></div>
          </div>
          <Meter label="Calories eaten" value={day.totals.kcal} max={t.kcal} color="var(--accent)" />
          <div className="grid3" style={{ marginTop: 14 }}>
            {([['Protein', day.totals.protein, t.protein, 'var(--protein)'], ['Carbs', day.totals.carbs, t.carbs, 'var(--carbs)'], ['Fat', day.totals.fat, t.fat, 'var(--fat)']] as const).map(([l, v, m, c]) => (
              <div key={l} className="stack" style={{ gap: 6 }}>
                <div style={{ fontSize: 13 }} className="muted">{l}</div>
                <div className="num" style={{ fontWeight: 600 }}>{Math.round(v)}<span className="faint" style={{ fontWeight: 400, fontSize: 13 }}> / {m} g</span></div>
                <Meter label={`${l} eaten`} value={v} max={m} color={c} />
              </div>
            ))}
          </div>
        </div>

        {visible.map((m) => {
          const list = groups[m];
          const tot = totalsFor(list);
          return (
            <section key={m} className="card flush" aria-label={MEAL_LABELS[m]}>
              <div className="row" style={{ padding: '12px 8px 8px 16px' }}>
                <div className="grow">
                  <div style={{ fontWeight: 600, fontSize: 16 }}>{MEAL_LABELS[m]}</div>
                  <div className="faint num" style={{ fontSize: 13 }}>{list.length ? `${Math.round(tot.kcal)} kcal · P ${Math.round(tot.protein)} · C ${Math.round(tot.carbs)} · F ${Math.round(tot.fat)}` : 'Nothing logged'}</div>
                </div>
                <button className="icon-btn" aria-label={`${MEAL_LABELS[m]} options`} onClick={() => setMenu(m)}><MoreHorizontal size={20} /></button>
                <button className="icon-btn" style={{ color: 'var(--accent)' }} aria-label={`Add to ${MEAL_LABELS[m]}`} onClick={() => openAdd(m)}><Plus size={22} /></button>
              </div>
              {list.map((e) => {
                const n = itemNutrients(e);
                return (
                  <button key={e.id} className="li" onClick={() => setEdit(e)}>
                    <div className="grow" style={{ minWidth: 0 }}>
                      <div className="t">{e.food.name} {e.demo && <span className="badge demo">Simulated</span>}</div>
                      <div className="s">{e.servingGrams === 1 ? `${round(e.quantity)} g` : `${round(e.quantity, 2)} × ${e.servingLabel}`} · P {round(n.protein)} · C {round(n.carbs)} · F {round(n.fat)}</div>
                    </div>
                    <div className="r num">{Math.round(n.kcal)}</div>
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
          {showMicros ? MICROS.map((m) => {
            const v = day.totals[m.key];
            return (
              <div key={m.key} style={{ padding: '6px 0' }}>
                <div className="row between" style={{ fontSize: 14, marginBottom: 4 }}><span>{m.label}</span><span className="num muted">{typeof v === 'number' ? round(v, m.unit === 'mg' ? 0 : 1) : 0} {m.unit}{m.dv ? ` / ${m.dv}` : ''}</span></div>
                {m.dv && <Meter label={`${m.label} of daily value`} value={v ?? 0} max={m.dv} color={m.key === 'sodium' || m.key === 'satFat' ? 'var(--warn)' : 'var(--good)'} />}
              </div>
            );
          }) : <div className="hint">Fiber, sodium, potassium, calcium, iron and vitamin C against FDA daily values. Packaged foods may not report every nutrient.</div>}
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
            <div className="hint">{groups[saving].length} items · {Math.round(totalsFor(groups[saving]).kcal)} kcal</div>
            <button className="btn primary block" type="submit" disabled={!saveName.trim()}>Save</button>
          </form>
        </Sheet>
      )}
    </div>
  );
}
