import { Plus } from 'lucide-react';
import type { Food } from '../../types';
import { round, scaleNutrients } from '../../lib/nutrition';
import { useStore } from '../../store/useStore';
import { sourceTag } from './FoodDetailSheet';

export function FoodRow({ food, onOpen, onQuickAdd, subtitle }: { food: Food; onOpen(): void; onQuickAdd?(): void; subtitle?: string }) {
  const s = food.servings[0];
  const n = scaleNutrients(food.per100, s.grams === 1 ? 100 : s.grams);
  const label = s.grams === 1 ? '100 g' : s.label;
  const hide = useStore((st) => st.settings.hideCalories);
  return (
    <div className="li" style={{ padding: 0 }}>
      <button className="li" style={{ flex: 1, paddingRight: 4 }} onClick={onOpen}>
        <div className="grow" style={{ minWidth: 0 }}>
          <div className="t clamp" title={food.name}>{food.name}</div>
          <div className="s">{subtitle ?? `${food.brand ? `${food.brand} · ` : ''}${label} · P ${round(n.protein)} · C ${round(n.carbs)} · F ${round(n.fat)}`}<span className="src-tag"> · {sourceTag(food)}</span></div>
        </div>
        {!hide && <div className="r"><b className="num">{Math.round(n.kcal)}</b> <span className="faint" style={{ fontSize: 13 }}>kcal</span></div>}
      </button>
      {onQuickAdd && (
        <button className="icon-btn" aria-label={`Quick add ${food.name}, ${label}`} onClick={onQuickAdd} style={{ marginRight: 6, color: 'var(--accent)' }}>
          <Plus size={22} />
        </button>
      )}
    </div>
  );
}
