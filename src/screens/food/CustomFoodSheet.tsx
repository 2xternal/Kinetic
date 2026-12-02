import { useState } from 'react';
import type { Food, Nutrients } from '../../types';
import { MICROS, perServingToPer100, round, scaleNutrients, validateNutrients } from '../../lib/nutrition';
import { useStore } from '../../store/useStore';
import { NumberField, Sheet, TextField, Toggle } from '../../components/ui';
import { uid } from '../../lib/id';

/** Create or edit a custom food from a nutrition label (values per serving). Also used for one-off Quick Add. */
export function CustomFoodSheet({ initial, barcode, quick, onClose, onSaved }: {
  initial?: Food; barcode?: string; quick?: boolean; onClose(): void; onSaved(f: Food): void;
}) {
  const saveCustomFood = useStore((s) => s.saveCustomFood);
  const trackMicros = useStore((s) => s.profile.trackMicros);
  const base = initial?.servings.find((s) => s.grams !== 1) ?? { label: '1 serving', grams: 100 };
  const start = initial ? scaleNutrients(initial.per100, base.grams) : undefined;
  const [name, setName] = useState(initial?.name ?? (quick ? 'Quick add' : ''));
  const [brand, setBrand] = useState(initial?.brand ?? '');
  const [servingLabel, setServingLabel] = useState(base.label);
  const [grams, setGrams] = useState<number | undefined>(base.grams);
  const [n, setN] = useState<Partial<Nutrients>>(start ? roundAll(start) : {});
  const [micros, setMicros] = useState(trackMicros || MICROS.some((m) => start?.[m.key] !== undefined));
  const [save, setSave] = useState(!quick);
  const [error, setError] = useState<string | null>(null);

  const set = (k: keyof Nutrients) => (v: number | undefined) => setN((p) => ({ ...p, [k]: v }));

  const submit = () => {
    if (!name.trim()) return setError('Give the food a name.');
    if (!grams || grams <= 0) return setError('Serving weight must be greater than 0 g.');
    const per: Nutrients = { kcal: n.kcal ?? NaN, protein: n.protein ?? 0, carbs: n.carbs ?? 0, fat: n.fat ?? 0 };
    if (!Number.isFinite(per.kcal)) return setError('Enter the calories per serving.');
    if (micros) for (const m of MICROS) if (n[m.key] !== undefined) (per as unknown as Record<string, number | undefined>)[m.key] = n[m.key];
    const v = validateNutrients(per);
    if (v) return setError(v);
    const food: Omit<Food, 'id' | 'source'> & { id?: string } = {
      id: initial?.id,
      name: name.trim(),
      brand: brand.trim() || undefined,
      barcode: barcode ?? initial?.barcode,
      per100: perServingToPer100(per, grams),
      servings: [{ label: servingLabel.trim() || '1 serving', grams }, { label: 'g', grams: 1 }],
    };
    const saved = save ? saveCustomFood(food) : { ...food, id: uid('quick'), source: 'custom' as const };
    onSaved(saved);
  };

  return (
    <Sheet title={initial ? 'Edit food' : quick ? 'Quick add' : 'Create food'} onClose={onClose}>
      <form className="stack" style={{ gap: 14 }} onSubmit={(e) => { e.preventDefault(); submit(); }} noValidate>
        <TextField label="Name" value={name} onChange={setName} placeholder="e.g. Overnight oats" />
        {!quick && <TextField label="Brand" value={brand} onChange={setBrand} optional />}
        {barcode && <div className="hint">Barcode {barcode} will be linked to this food.</div>}
        <div className="grid2">
          <TextField label="Serving name" value={servingLabel} onChange={setServingLabel} />
          <NumberField label="Serving weight" unit="g" value={grams} onChange={setGrams} min={0.1} max={5000} />
        </div>
        <div className="eyebrow" style={{ marginTop: 4 }}>Nutrition per serving</div>
        <div className="grid2">
          <NumberField label="Calories" unit="kcal" value={n.kcal} onChange={set('kcal')} max={10000} />
          <NumberField label="Protein" unit="g" value={n.protein} onChange={set('protein')} optional max={1000} />
          <NumberField label="Carbohydrate" unit="g" value={n.carbs} onChange={set('carbs')} optional max={1000} />
          <NumberField label="Fat" unit="g" value={n.fat} onChange={set('fat')} optional max={1000} />
        </div>
        <div className="row between">
          <span>Micronutrients</span>
          <Toggle checked={micros} onChange={setMicros} label="Enter micronutrients" />
        </div>
        {micros && (
          <div className="grid2">
            {MICROS.map((m) => <NumberField key={m.key} label={m.label} unit={m.unit} value={n[m.key]} onChange={set(m.key)} optional max={100000} />)}
          </div>
        )}
        {quick && (
          <div className="row between">
            <span>Save to My foods</span>
            <Toggle checked={save} onChange={setSave} label="Save to My foods" />
          </div>
        )}
        {error && <div className="err" role="alert">{error}</div>}
        <button className="btn primary block" type="submit">{initial ? 'Save food' : quick ? 'Continue' : 'Create food'}</button>
      </form>
    </Sheet>
  );
}

function roundAll(n: Nutrients): Partial<Nutrients> {
  const o: Partial<Nutrients> = {};
  for (const [k, v] of Object.entries(n)) if (typeof v === 'number') o[k as keyof Nutrients] = round(v, 1);
  return o;
}
