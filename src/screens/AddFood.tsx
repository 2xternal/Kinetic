import { useEffect, useMemo, useState } from 'react';
import { Search, ScanBarcode, Zap, PenLine, ChefHat, Loader2, WifiOff, UtensilsCrossed, Trash2 } from 'lucide-react';
import type { Food, MealType } from '../types';
import { useStore } from '../store/useStore';
import { MEAL_LABELS, totalsFor } from '../lib/nutrition';
import { formatDay } from '../lib/dates';
import { Confirm, Empty } from '../components/ui';
import { useAddContext } from './food/addContext';
import { useFoodSearch } from './food/useFoodSearch';
import { FoodRow } from './food/FoodRow';
import { FoodDetailSheet } from './food/FoodDetailSheet';
import { CustomFoodSheet } from './food/CustomFoodSheet';
import { BarcodeSheet } from './food/BarcodeSheet';
import { RecipeSheet } from './food/RecipeSheet';

type View = 'recent' | 'frequent' | 'favorites' | 'meals' | 'mine';
const MEALS: MealType[] = ['breakfast', 'lunch', 'dinner', 'snack', 'pre_workout', 'post_workout'];

export function AddFood() {
  const { entries, favorites, savedMeals, customFoods, selectedDate, addEntries, deleteSavedMeal, profile } = useStore();
  const hide = useStore((s) => s.settings.hideCalories);
  const { meal, setMeal } = useAddContext();
  const [q, setQ] = useState('');
  const [view, setView] = useState<View>('recent');
  const [open, setOpen] = useState<Food | null>(null);
  const [sheet, setSheet] = useState<null | 'barcode' | 'custom' | 'quick' | 'recipe'>(null);
  const [barcode, setBarcode] = useState<string | undefined>();
  const [delMeal, setDelMeal] = useState<string | null>(null);
  const { all, local, remote } = useFoodSearch(q);
  const offline = useOnline() === false;

  const recent = useMemo(() => {
    const seen = new Set<string>();
    const out: Food[] = [];
    for (const e of [...entries].sort((a, b) => b.createdAt - a.createdAt)) {
      if (seen.has(e.food.id)) continue;
      seen.add(e.food.id);
      out.push(e.food);
      if (out.length >= 20) break;
    }
    return out;
  }, [entries]);
  const frequent = useMemo(() => {
    const counts = new Map<string, { f: Food; n: number }>();
    for (const e of entries) {
      const c = counts.get(e.food.id) ?? { f: e.food, n: 0 };
      c.n++;
      counts.set(e.food.id, c);
    }
    return [...counts.values()].sort((a, b) => b.n - a.n).slice(0, 20);
  }, [entries]);
  const favFoods = useMemo(() => {
    const byId = new Map([...all, ...recent].map((f) => [f.id, f]));
    return favorites.map((id) => byId.get(id)).filter((f): f is Food => !!f);
  }, [favorites, all, recent]);

  const quickAdd = (f: Food) => {
    const s = f.servings[0];
    addEntries(selectedDate, meal, [{ food: f, servingLabel: s.label, servingGrams: s.grams, quantity: s.grams === 1 ? 100 : 1 }]);
  };
  const remoteFoods = remote.foods.filter((f) => !local.some((l) => l.barcode && l.barcode === f.barcode));
  const meals = MEALS.filter((m) => profile.athleteMode || !m.includes('workout'));

  return (
    <div className="screen">
      <div className="topbar">
        <h1>Add food</h1>
        <span className="sub">{formatDay(selectedDate)}</span>
      </div>

      <div className="chips" style={{ marginBottom: 12 }} role="group" aria-label="Meal">
        {meals.map((m) => <button key={m} className="chip" aria-pressed={meal === m} onClick={() => setMeal(m)}>{MEAL_LABELS[m]}</button>)}
      </div>

      {offline && <div className="card row" style={{ gap: 10, marginBottom: 12, padding: '10px 14px' }} role="status"><WifiOff size={16} className="faint" /><span className="muted" style={{ fontSize: 14 }}>You’re offline. Built-in foods, your foods and logging still work.</span></div>}
      <div className="search" style={{ marginBottom: 12 }}>
        <Search size={18} />
        <input className="input" type="search" placeholder="Search foods" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search foods" autoFocus />
      </div>

      {!q && (
        <div className="grid2" style={{ gridTemplateColumns: 'repeat(4, minmax(0,1fr))', gap: 8, marginBottom: 16 }}>
          {([['barcode', ScanBarcode, 'Scan'], ['quick', Zap, 'Quick add'], ['custom', PenLine, 'Create'], ['recipe', ChefHat, 'Recipe']] as const).map(([k, Icon, l]) => (
            <button key={k} className="card" style={{ display: 'grid', justifyItems: 'center', gap: 6, padding: '14px 4px', fontSize: 13, fontWeight: 500 }} onClick={() => { setBarcode(undefined); setSheet(k); }}>
              <Icon size={22} color="var(--accent)" />{l}
            </button>
          ))}
        </div>
      )}

      {q ? (
        <div className="stack">
          <div className="card flush">
            {local.map((f) => <FoodRow key={f.id} food={f} onOpen={() => setOpen(f)} onQuickAdd={() => quickAdd(f)} />)}
            {local.length === 0 && <div className="hint" style={{ padding: 16 }}>No matches in your foods or the built-in USDA database.</div>}
          </div>
          {q.trim().length >= 3 && (
            <>
              <div className="section-title row between" style={{ margin: '8px 4px 0' }}>
                <span>Open Food Facts</span>
                {remote.loading && <Loader2 size={16} className="spin faint" />}
              </div>
              {remote.loading && !remoteFoods.length && <div className="card stack">{[0, 1, 2].map((i) => <div key={i} className="skeleton" style={{ height: 36 }} />)}</div>}
              {remote.error && (
                <div className="card row" style={{ gap: 10 }}>
                  <WifiOff size={18} className="faint" />
                  <span className="muted" style={{ fontSize: 14 }}>{remote.error} Showing results from the offline database.</span>
                </div>
              )}
              {!remote.loading && !remote.error && remoteFoods.length === 0 && <div className="hint" style={{ padding: '0 4px' }}>No packaged products found.</div>}
              {remoteFoods.length > 0 && <div className="card flush">{remoteFoods.map((f) => <FoodRow key={f.id} food={f} onOpen={() => setOpen(f)} onQuickAdd={() => quickAdd(f)} />)}</div>}
            </>
          )}
          <button className="btn block" onClick={() => setSheet('custom')}><PenLine size={16} /> Can’t find it? Create a food</button>
        </div>
      ) : (
        <>
          <div className="chips" style={{ marginBottom: 12 }}>
            {([['recent', 'Recent'], ['frequent', 'Frequent'], ['favorites', 'Favorites'], ['meals', 'Saved meals'], ['mine', 'My foods']] as const).map(([k, l]) => (
              <button key={k} className="chip" aria-pressed={view === k} onClick={() => setView(k)}>{l}</button>
            ))}
          </div>
          {view === 'recent' && (recent.length ? <div className="card flush">{recent.map((f) => <FoodRow key={f.id} food={f} onOpen={() => setOpen(f)} onQuickAdd={() => quickAdd(f)} />)}</div>
            : <Empty icon={<UtensilsCrossed size={30} />} title="Nothing logged yet" body="Search above or browse the built-in database. Foods you log will show up here." />)}
          {view === 'frequent' && (frequent.length ? <div className="card flush">{frequent.map(({ f, n }) => <FoodRow key={f.id} food={f} onOpen={() => setOpen(f)} onQuickAdd={() => quickAdd(f)} subtitle={`Logged ${n}×`} />)}</div>
            : <Empty icon={<UtensilsCrossed size={30} />} title="No frequent foods yet" />)}
          {view === 'favorites' && (favFoods.length ? <div className="card flush">{favFoods.map((f) => <FoodRow key={f.id} food={f} onOpen={() => setOpen(f)} onQuickAdd={() => quickAdd(f)} />)}</div>
            : <Empty icon={<UtensilsCrossed size={30} />} title="No favorites" body="Tap the star on any food to keep it here." />)}
          {view === 'meals' && (savedMeals.length ? (
            <div className="card flush">
              {savedMeals.map((m) => {
                const t = totalsFor(m.items);
                return (
                  <div key={m.id} className="li" style={{ padding: 0 }}>
                    <button className="li grow" onClick={() => addEntries(selectedDate, meal, m.items)}>
                      <div className="grow"><div className="t">{m.name}</div><div className="s">{m.items.length} items · P {Math.round(t.protein)} · C {Math.round(t.carbs)} · F {Math.round(t.fat)}</div></div>
                      {!hide && <div className="r"><b className="num">{Math.round(t.kcal)}</b> <span className="faint" style={{ fontSize: 13 }}>kcal</span></div>}
                    </button>
                    <button className="icon-btn" aria-label={`Delete saved meal ${m.name}`} onClick={() => setDelMeal(m.id)} style={{ marginRight: 6 }}><Trash2 size={18} /></button>
                  </div>
                );
              })}
            </div>
          ) : <Empty icon={<UtensilsCrossed size={30} />} title="No saved meals" body="On the Nutrition tab, use “Save as meal” on any meal to reuse it in one tap." />)}
          {view === 'mine' && (customFoods.length ? <div className="card flush">{customFoods.map((f) => <FoodRow key={f.id} food={f} onOpen={() => setOpen(f)} onQuickAdd={() => quickAdd(f)} />)}</div>
            : <Empty icon={<UtensilsCrossed size={30} />} title="No custom foods or recipes" action={<button className="btn sm" onClick={() => setSheet('custom')}>Create a food</button>} />)}
          {!q && <div className="hint" style={{ margin: '14px 4px' }}>Built-in values from USDA FoodData Central. Packaged products from Open Food Facts when online.</div>}
        </>
      )}

      {open && <FoodDetailSheet food={open} meal={meal} date={selectedDate} onClose={() => setOpen(null)} />}
      {sheet === 'barcode' && (
        <BarcodeSheet onClose={() => setSheet(null)} onFound={(f) => { setSheet(null); setOpen(f); }} onCreate={(c) => { setBarcode(c); setSheet('custom'); }} />
      )}
      {(sheet === 'custom' || sheet === 'quick') && (
        <CustomFoodSheet quick={sheet === 'quick'} barcode={barcode} onClose={() => setSheet(null)} onSaved={(f) => { setSheet(null); setOpen(f); }} />
      )}
      {sheet === 'recipe' && <RecipeSheet onClose={() => { setSheet(null); setView('mine'); }} />}
      {delMeal && (
        <Confirm title="Delete saved meal?" body="Logged entries are not affected." confirmLabel="Delete" danger onCancel={() => setDelMeal(null)}
          onConfirm={() => { deleteSavedMeal(delMeal); setDelMeal(null); }} />
      )}
    </div>
  );
}

function useOnline() {
  const [on, setOn] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine));
  useEffect(() => {
    const up = () => setOn(true), down = () => setOn(false);
    window.addEventListener('online', up);
    window.addEventListener('offline', down);
    return () => { window.removeEventListener('online', up); window.removeEventListener('offline', down); };
  }, []);
  return on;
}
