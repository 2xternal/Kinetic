import { useMemo, useState } from 'react';
import { Copy, Star, Trash2 } from 'lucide-react';
import type { Food, FoodEntry, MealType } from '../../types';
import { MEAL_LABELS, MICROS, itemNutrients, macroSplit, round } from '../../lib/nutrition';
import { useStore } from '../../store/useStore';
import { Confirm, Sheet, Stepper } from '../../components/ui';
import { Donut } from '../../components/charts';
import { addDays, todayKey } from '../../lib/dates';

const MEALS: MealType[] = ['breakfast', 'lunch', 'dinner', 'snack', 'pre_workout', 'post_workout'];

export function sourceLabel(f: Food) {
  return f.source === 'usda' ? 'USDA FoodData Central' : f.source === 'off' ? 'Open Food Facts (crowd-sourced label data)' : f.source === 'recipe' ? 'Your recipe (calculated from ingredients)' : f.id.startsWith('quick') ? 'Quick add (your estimate)' : 'Your food (entered by you)';
}
export function sourceTag(f: Food) {
  return f.source === 'usda' ? 'USDA' : f.source === 'off' ? 'Open Food Facts' : f.source === 'recipe' ? 'Recipe' : 'Yours';
}

/** Extra measures offered for every food: ounces, and millilitres for drinks and foods measured by volume (1 ml ≈ 1 g). */
export function servingOptions(food: Food) {
  const list = [...food.servings];
  const has = (l: string) => list.some((s) => s.label === l);
  if (!list.some((s) => s.grams === 1)) list.push({ label: 'g', grams: 1 });
  if (!has('oz')) list.push({ label: 'oz', grams: 28.35 });
  const liquid = /\b(ml|cup|fl oz|glass|bottle|can)\b/i.test(food.servings.map((s) => s.label).join(' ')) || /milk|juice|drink|water|smoothie|shake/i.test(food.name);
  if (liquid && !has('100 ml')) list.push({ label: '100 ml', grams: 100 });
  return list;
}

/** Pick serving + quantity for a food, see live nutrition, and add or update the log entry. */
export function FoodDetailSheet({ food, meal: initialMeal, date, entry, onClose, onDone }: {
  food: Food; meal: MealType; date: string; entry?: FoodEntry; onClose(): void; onDone?(): void;
}) {
  const { addEntries, updateEntry, deleteEntry, duplicateEntry, favorites, toggleFavorite, profile, settings } = useStore();
  const servings = useMemo(() => servingOptions(food), [food]);
  const [servingIdx, setServingIdx] = useState(() => {
    if (!entry) return 0;
    const i = servings.findIndex((s) => s.label === entry.servingLabel && s.grams === entry.servingGrams);
    return i >= 0 ? i : 0;
  });
  const [entryDate, setEntryDate] = useState(entry?.date ?? date);
  const serving = servings[servingIdx] ?? { label: 'g', grams: 1 };
  const isGram = serving.grams === 1;
  const [qty, setQty] = useState(entry ? entry.quantity : isGram ? 100 : 1);
  const [meal, setMeal] = useState<MealType>(entry?.meal ?? initialMeal);
  const [confirmDel, setConfirmDel] = useState(false);
  const n = useMemo(() => itemNutrients({ food, servingLabel: serving.label, servingGrams: serving.grams, quantity: qty }), [food, serving, qty]);
  const split = macroSplit(n);
  const fav = favorites.includes(food.id);
  const valid = qty > 0 && qty <= 5000;

  const submit = () => {
    if (!valid) return;
    const item = { food, servingLabel: serving.label, servingGrams: serving.grams, quantity: qty };
    if (entry) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(entryDate)) return;
      updateEntry(entry.id, { ...item, meal, date: entryDate, demo: undefined });
      useStore.getState().toast(entryDate !== entry.date ? 'Entry moved' : 'Entry updated');
    } else addEntries(date, meal, [item]);
    onDone?.();
    onClose();
  };

  return (
    <Sheet title={entry ? 'Edit entry' : 'Add food'} onClose={onClose}
      actions={<button className="icon-btn" aria-pressed={fav} aria-label={fav ? 'Remove from favorites' : 'Add to favorites'} onClick={() => toggleFavorite(food.id)}>
        <Star size={20} fill={fav ? 'var(--fat)' : 'none'} color={fav ? 'var(--fat)' : 'currentColor'} /></button>}>
      <div className="stack" style={{ gap: 16 }}>
        <div>
          <div style={{ font: '650 19px/1.25 var(--font-display)', letterSpacing: '-.01em', overflowWrap: 'anywhere' }}>{food.name}</div>
          <div className="faint" style={{ fontSize: 13 }}>{food.brand ? `${food.brand} · ` : ''}{sourceLabel(food)}</div>
        </div>

        <div className="row" style={{ gap: 18 }}>
          <Donut size={104} stroke={12} parts={[
            { label: 'Protein', value: split.protein, color: 'var(--protein)' },
            { label: 'Carbs', value: split.carbs, color: 'var(--carbs)' },
            { label: 'Fat', value: split.fat, color: 'var(--fat)' },
          ]}>
            {settings.hideCalories ? <div className="faint" style={{ fontSize: 11 }}>Macros</div> : <div><div className="num" style={{ font: '700 22px/1 var(--font-display)' }}>{Math.round(n.kcal)}</div><div className="faint" style={{ fontSize: 11 }}>kcal</div></div>}
          </Donut>
          <div className="grow stack" style={{ gap: 8 }}>
            {([['Protein', n.protein, 'var(--protein)', split.protein], ['Carbs', n.carbs, 'var(--carbs)', split.carbs], ['Fat', n.fat, 'var(--fat)', split.fat]] as const).map(([l, v, c, p]) => (
              <div key={l} className="row between" style={{ fontSize: 15 }}>
                <span className="row" style={{ gap: 8 }}><i className="dot" style={{ background: c }} />{l}</span>
                <span className="num"><b>{round(v, 1)} g</b> <span className="faint">{Math.round(p * 100)}%</span></span>
              </div>
            ))}
          </div>
        </div>

        <div className="grid2" style={{ alignItems: 'end' }}>
          <label className="field">
            <span>Serving</span>
            <select className="input" value={servingIdx} onChange={(e) => {
              const i = +e.target.value;
              const s = servings[i];
              if (s.grams === 1 && serving.grams !== 1) setQty(Math.round(serving.grams * qty));
              else if (s.grams !== 1 && serving.grams === 1) setQty(Math.max(0.25, round(qty / s.grams, 2)));
              setServingIdx(i);
            }}>
              {servings.map((s, i) => <option key={i} value={i}>{s.grams === 1 ? 'grams' : s.label === 'oz' ? 'ounces (28.35 g)' : s.label === '100 ml' ? '100 ml (≈100 g)' : `${s.label} (${round(s.grams, 1)} g)`}</option>)}
            </select>
          </label>
          <div className="field">
            <span>{isGram ? 'Amount (g)' : 'Servings'}</span>
            <Stepper label={isGram ? 'grams' : 'servings'} value={qty} onChange={setQty} step={isGram ? 10 : 0.25} min={isGram ? 1 : 0.25} max={5000} />
          </div>
        </div>
        {!valid && <span className="err">Enter an amount greater than 0.</span>}
        <div className="faint" style={{ fontSize: 13, marginTop: -8 }}>Total {round(serving.grams * qty, 1)} g</div>

        {entry && (
          <label className="field"><span>Date</span><input className="input" type="date" value={entryDate} max={addDays(todayKey(), 1)} onChange={(e) => e.target.value && setEntryDate(e.target.value)} /></label>
        )}
        <div className="field">
          <span>Meal</span>
          <div className="chips">
            {MEALS.filter((m) => profile.athleteMode || !m.includes('workout') || m === meal).map((m) => (
              <button key={m} className="chip" aria-pressed={meal === m} onClick={() => setMeal(m)}>{MEAL_LABELS[m]}</button>
            ))}
          </div>
        </div>

        <details className="card" style={{ padding: '4px 16px', background: 'var(--card-2)', border: 0 }}>
          <summary style={{ padding: '10px 0', fontWeight: 600, fontSize: 15, cursor: 'pointer' }}>Full nutrition</summary>
          <div className="kv"><span>Energy</span><span>{Math.round(n.kcal)} kcal</span></div>
          {MICROS.map((m) => (
            <div key={m.key} className="kv">
              <span>{m.label}</span>
              <span>{typeof n[m.key] === 'number' ? `${round(n[m.key] as number, m.unit === 'mg' ? 0 : 1)} ${m.unit}${m.dv ? ` · ${Math.round(((n[m.key] as number) / m.dv) * 100)}% DV` : ''}` : 'Not reported'}</span>
            </div>
          ))}
          <div className="hint" style={{ padding: '8px 0 10px' }}>Per 100 g: {Math.round(food.per100.kcal)} kcal · P {round(food.per100.protein, 1)} · C {round(food.per100.carbs, 1)} · F {round(food.per100.fat, 1)}. % DV uses FDA daily values.</div>
        </details>

        <button className="btn primary block" onClick={submit} disabled={!valid}>{entry ? 'Save changes' : `Add to ${MEAL_LABELS[meal]}`}</button>
        {entry && (
          <div className="grid2">
            <button className="btn" onClick={() => { duplicateEntry(entry.id); onClose(); }}><Copy size={16} /> Duplicate</button>
            <button className="btn danger" onClick={() => setConfirmDel(true)}><Trash2 size={16} /> Delete</button>
          </div>
        )}
      </div>
      {confirmDel && entry && (
        <Confirm title="Delete this entry?" body={`${food.name} will be removed from ${MEAL_LABELS[entry.meal]}.`} confirmLabel="Delete" danger
          onCancel={() => setConfirmDel(false)} onConfirm={() => { deleteEntry(entry.id); setConfirmDel(false); onClose(); }} />
      )}
    </Sheet>
  );
}
