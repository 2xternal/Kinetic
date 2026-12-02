import { useState } from 'react';
import { Search, X } from 'lucide-react';
import type { LoggedItem } from '../../types';
import { itemNutrients, round, totalsFor } from '../../lib/nutrition';
import { useStore } from '../../store/useStore';
import { NumberField, Sheet, Stepper, TextField } from '../../components/ui';
import { useFoodSearch } from './useFoodSearch';
import { FoodRow } from './FoodRow';

/** Build a recipe from ingredients. Saved as a food whose portion = total weight / portions. */
export function RecipeSheet({ onClose }: { onClose(): void }) {
  const createRecipe = useStore((s) => s.createRecipe);
  const [name, setName] = useState('');
  const [portions, setPortions] = useState<number | undefined>(2);
  const [items, setItems] = useState<LoggedItem[]>([]);
  const [q, setQ] = useState('');
  const [error, setError] = useState<string | null>(null);
  const { local } = useFoodSearch(q);
  const totals = totalsFor(items);

  const save = () => {
    try {
      if (!name.trim()) throw new Error('Name the recipe.');
      createRecipe(name.trim(), items, portions ?? 0);
      onClose();
    } catch (e) {
      setError((e as Error).message);
    }
  };

  return (
    <Sheet title="New recipe" onClose={onClose} full>
      <div className="stack" style={{ gap: 14 }}>
        <div className="grid2">
          <TextField label="Recipe name" value={name} onChange={setName} placeholder="e.g. Chicken rice bowl" />
          <NumberField label="Portions" value={portions} onChange={setPortions} min={1} max={100} />
        </div>
        <div className="card flush">
          {items.length === 0 && <div className="hint" style={{ padding: 16 }}>Search below to add ingredients.</div>}
          {items.map((it, i) => (
            <div key={i} className="li">
              <div className="grow"><div className="t">{it.food.name}</div><div className="s">{Math.round(itemNutrients(it).kcal)} kcal</div></div>
              <Stepper label={`${it.food.name} grams`} value={it.quantity * it.servingGrams} step={10} min={1}
                onChange={(g) => setItems(items.map((x, j) => (j === i ? { ...x, servingLabel: 'g', servingGrams: 1, quantity: g } : x)))} />
              <button className="icon-btn" aria-label={`Remove ${it.food.name}`} onClick={() => setItems(items.filter((_, j) => j !== i))}><X size={18} /></button>
            </div>
          ))}
        </div>
        {items.length > 0 && (
          <div className="hint num">Total {Math.round(totals.kcal)} kcal · per portion {Math.round(totals.kcal / (portions || 1))} kcal, P {round(totals.protein / (portions || 1))} g, C {round(totals.carbs / (portions || 1))} g, F {round(totals.fat / (portions || 1))} g</div>
        )}
        <div className="search"><Search size={18} /><input className="input" placeholder="Add ingredient" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search ingredients" /></div>
        {q && (
          <div className="card flush">
            {local.slice(0, 8).map((f) => (
              <FoodRow key={f.id} food={f} onOpen={() => { const s = f.servings[0]; setItems([...items, { food: f, servingLabel: 'g', servingGrams: 1, quantity: s.grams === 1 ? 100 : s.grams }]); setQ(''); }} />
            ))}
            {local.length === 0 && <div className="hint" style={{ padding: 16 }}>No matches in the offline database.</div>}
          </div>
        )}
        {error && <div className="err" role="alert">{error}</div>}
        <button className="btn primary block" onClick={save} disabled={!items.length}>Save recipe</button>
      </div>
    </Sheet>
  );
}
