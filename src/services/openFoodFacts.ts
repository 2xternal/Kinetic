import type { Food, Nutrients, Serving } from '../types';

/**
 * Open Food Facts client (https://world.openfoodfacts.org). No API key is required.
 * OFF asks clients to identify themselves; browsers cannot set User-Agent, so we pass app_name.
 * Network failures resolve to an `{ ok:false }` result so callers can fall back to the offline database.
 */
const BASE = 'https://world.openfoodfacts.org';
const FIELDS = 'code,product_name,brands,nutriments,serving_size,serving_quantity,quantity';

export type OffResult<T> = { ok: true; data: T } | { ok: false; error: string };

async function getJson(url: string, timeoutMs = 7000): Promise<unknown> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: ctrl.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(t);
  }
}

const num = (v: unknown): number | undefined => {
  const n = typeof v === 'string' ? parseFloat(v) : typeof v === 'number' ? v : NaN;
  return Number.isFinite(n) ? n : undefined;
};

/** Map an OFF product to our Food shape. Returns null when energy or macros are missing. */
export function mapOffProduct(p: Record<string, unknown>): Food | null {
  const n = (p.nutriments ?? {}) as Record<string, unknown>;
  let kcal = num(n['energy-kcal_100g']);
  if (kcal === undefined) {
    const kj = num(n['energy_100g']);
    if (kj !== undefined) kcal = kj / 4.184;
  }
  const protein = num(n['proteins_100g']);
  const carbs = num(n['carbohydrates_100g']);
  const fat = num(n['fat_100g']);
  const name = String(p.product_name ?? '').trim();
  if (!name || kcal === undefined || protein === undefined || carbs === undefined || fat === undefined) return null;
  const salt = num(n['salt_100g']);
  const sodiumG = num(n['sodium_100g']) ?? (salt !== undefined ? salt / 2.5 : undefined);
  const per100: Nutrients = {
    kcal, protein, carbs, fat,
    fiber: num(n['fiber_100g']),
    sugar: num(n['sugars_100g']),
    satFat: num(n['saturated-fat_100g']),
    sodium: sodiumG !== undefined ? sodiumG * 1000 : undefined,
    potassium: mgFromG(num(n['potassium_100g'])),
    calcium: mgFromG(num(n['calcium_100g'])),
    iron: mgFromG(num(n['iron_100g'])),
    vitC: mgFromG(num(n['vitamin-c_100g'])),
  };
  const servings: Serving[] = [];
  const sq = num(p.serving_quantity);
  if (sq && sq > 0) servings.push({ label: `1 serving (${String(p.serving_size ?? `${sq} g`)})`, grams: sq });
  servings.push({ label: '100 g', grams: 100 }, { label: 'g', grams: 1 });
  const code = String(p.code ?? '');
  return {
    id: `off-${code || name}`,
    name,
    brand: String(p.brands ?? '').split(',')[0]?.trim() || undefined,
    per100,
    servings,
    source: 'off',
    barcode: code || undefined,
  };
}
const mgFromG = (g?: number) => (g === undefined ? undefined : g * 1000);

export async function searchOff(query: string): Promise<OffResult<Food[]>> {
  try {
    const url = `${BASE}/cgi/search.pl?search_terms=${encodeURIComponent(query)}&search_simple=1&json=1&page_size=20&fields=${FIELDS}&app_name=Kinetic`;
    const json = (await getJson(url)) as { products?: Record<string, unknown>[] };
    const foods = (json.products ?? []).map(mapOffProduct).filter((f): f is Food => !!f);
    return { ok: true, data: foods };
  } catch (e) {
    return { ok: false, error: describe(e) };
  }
}

export function isValidBarcode(code: string): boolean {
  return /^\d{8}$|^\d{12,14}$/.test(code);
}

export async function lookupBarcode(code: string): Promise<OffResult<Food | null>> {
  if (!isValidBarcode(code)) return { ok: false, error: 'Barcodes are 8, 12, 13 or 14 digits.' };
  try {
    const json = (await getJson(`${BASE}/api/v2/product/${code}.json?fields=${FIELDS}&app_name=Kinetic`)) as {
      status?: number;
      product?: Record<string, unknown>;
    };
    if (json.status !== 1 || !json.product) return { ok: true, data: null };
    return { ok: true, data: mapOffProduct({ ...json.product, code }) };
  } catch (e) {
    return { ok: false, error: describe(e) };
  }
}

function describe(e: unknown): string {
  if (e instanceof DOMException && e.name === 'AbortError') return 'The food database took too long to respond.';
  if (typeof navigator !== 'undefined' && !navigator.onLine) return 'You are offline.';
  return 'The online food database could not be reached.';
}
