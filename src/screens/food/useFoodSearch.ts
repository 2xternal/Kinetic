import { useEffect, useMemo, useState } from 'react';
import type { Food } from '../../types';
import { FOODS, searchFoods } from '../../data/foods';
import { searchOff } from '../../services/openFoodFacts';
import { useStore } from '../../store/useStore';

/** Local results are instant; Open Food Facts results stream in after a debounce. */
export function useFoodSearch(query: string) {
  const customFoods = useStore((s) => s.customFoods);
  const all = useMemo(() => [...customFoods, ...FOODS], [customFoods]);
  const local = useMemo(() => (query.trim() ? searchFoods(all, query, 30) : []), [all, query]);
  const [remote, setRemote] = useState<{ q: string; foods: Food[]; error?: string; loading: boolean }>({ q: '', foods: [], loading: false });

  useEffect(() => {
    const q = query.trim();
    if (q.length < 3) { setRemote({ q, foods: [], loading: false }); return; }
    setRemote((r) => ({ ...r, q, loading: true, error: undefined }));
    let alive = true;
    const t = setTimeout(async () => {
      const res = await searchOff(q);
      if (!alive) return;
      setRemote(res.ok ? { q, foods: res.data, loading: false } : { q, foods: [], loading: false, error: res.error });
    }, 450);
    return () => { alive = false; clearTimeout(t); };
  }, [query]);

  return { all, local, remote };
}
