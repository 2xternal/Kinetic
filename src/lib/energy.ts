import type { ActivityLevel, DailyMetrics, DataSource, DayType, Goal, Intensity, Profile, Targets, Workout, WorkoutType } from '../types';

export const ACTIVITY_FACTORS: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  very: 1.725,
  extreme: 1.9,
};

/**
 * Mifflin-St Jeor resting energy (kcal/day).
 * Men: 10W + 6.25H − 5A + 5. Women: 10W + 6.25H − 5A − 161.
 * "Unspecified" uses the midpoint constant (−78).
 */
export function bmrMifflin(p: Pick<Profile, 'weightKg' | 'heightCm' | 'age' | 'sex'>): number | null {
  if (!p.weightKg || !p.heightCm || !p.age) return null;
  const s = p.sex === 'male' ? 5 : p.sex === 'female' ? -161 : -78;
  return 10 * p.weightKg + 6.25 * p.heightCm - 5 * p.age + s;
}

/** Compendium-of-Physical-Activities style MET values by sport and intensity. */
export const METS: Record<WorkoutType, Record<Intensity, number>> = {
  run: { easy: 7, moderate: 9.8, hard: 11.5, max: 13.5 },
  cycle: { easy: 5.8, moderate: 8, hard: 10, max: 12 },
  swim: { easy: 5.8, moderate: 8.3, hard: 10, max: 11 },
  strength: { easy: 3.5, moderate: 5, hard: 6, max: 7 },
  other: { easy: 4, moderate: 6, hard: 8, max: 10 },
};

/** Net active kcal for a workout: (MET − 1) × kg × hours (resting energy is counted separately). */
export function estimateWorkoutKcal(type: WorkoutType, intensity: Intensity, durationMin: number, weightKg = 70): number {
  if (!(durationMin > 0)) return 0;
  return Math.round((METS[type][intensity] - 1) * weightKg * (durationMin / 60));
}

export const INTENSITY_LOAD: Record<Intensity, number> = { easy: 1, moderate: 2, hard: 3, max: 4 };
/** Simple session load: minutes × intensity weight (similar idea to session-RPE load). */
export const workoutLoad = (w: Pick<Workout, 'durationMin' | 'intensity'>) => w.durationMin * INTENSITY_LOAD[w.intensity];

export const DEFAULT_PRIORITY: DataSource[] = ['manual', 'garmin', 'apple_health', 'demo'];

type MetricKey = Exclude<keyof DailyMetrics, 'date' | 'source'>;
export type Merged = { [K in MetricKey]?: { value: number; source: DataSource } };

/** Pick each metric from the highest-priority source that has it. Sources are never summed. */
export function mergeDailyMetrics(rows: DailyMetrics[], priority: DataSource[] = DEFAULT_PRIORITY): Merged {
  const sorted = [...rows].sort((a, b) => rank(a.source, priority) - rank(b.source, priority));
  const out: Merged = {};
  const keys: MetricKey[] = ['restingKcal', 'activeKcal', 'steps', 'restingHr', 'avgHr', 'hrv', 'sleepMin', 'recovery'];
  for (const k of keys) {
    const hit = sorted.find((r) => typeof r[k] === 'number');
    if (hit) out[k] = { value: hit[k] as number, source: hit.source };
  }
  return out;
}

const rank = (s: DataSource, p: DataSource[]) => {
  const i = p.indexOf(s);
  return i === -1 ? 99 : i;
};

export interface DayEnergy {
  resting: number;
  restingSource: DataSource | 'estimate' | 'none';
  active: number;
  activeSources: (DataSource)[];
  total: number;
  intake: number;
  balance: number;
}

/**
 * Total energy expenditure = resting + active.
 * - Resting: wearable/manual daily value, otherwise Mifflin-St Jeor estimate.
 * - Active: the daily active value from the chosen source (it already includes that source's
 *   workouts), plus workouts from *other* sources that were not de-duplicated away. Manual daily
 *   active is "other activity outside workouts", so manual workouts are always added.
 */
export function computeDayEnergy(opts: {
  intake: number;
  metrics: DailyMetrics[];
  workouts: Workout[];
  bmr: number | null;
  priority?: DataSource[];
}): DayEnergy {
  const merged = mergeDailyMetrics(opts.metrics, opts.priority);
  const resting = merged.restingKcal?.value ?? opts.bmr ?? 0;
  const restingSource = merged.restingKcal?.source ?? (opts.bmr ? 'estimate' : 'none');
  const activeSrc = merged.activeKcal?.source;
  let active = merged.activeKcal?.value ?? 0;
  const sources = new Set<DataSource>();
  if (activeSrc) sources.add(activeSrc);
  for (const w of opts.workouts) {
    if (activeSrc && w.source === activeSrc && activeSrc !== 'manual') continue;
    active += w.kcal;
    sources.add(w.source);
  }
  const total = Math.round(resting + active);
  return {
    resting: Math.round(resting),
    restingSource,
    active: Math.round(active),
    activeSources: [...sources],
    total,
    intake: Math.round(opts.intake),
    balance: Math.round(opts.intake - total),
  };
}

export interface ComputedTargets {
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  waterMl: number;
  steps: number;
  basis: 'personalized' | 'default';
  notes: string[];
}

export const isMinor = (p: Pick<Profile, 'age'>) => typeof p.age === 'number' && p.age < 18;

const GOAL_FACTOR: Record<Goal, number> = { performance: 1, maintain: 1, gain: 1.1, lose: 0.85 };
const PROTEIN_G_PER_KG: Record<Goal, number> = { performance: 1.8, maintain: 1.6, gain: 1.8, lose: 2.0 };

/**
 * Daily targets.
 * - Energy: BMR × activity factor × goal factor, ±10 % on training/rest days in athlete mode.
 * - Under 18: never apply a deficit (goal factor floored at 1.0).
 * - Adults with a deficit goal are floored at BMR × 1.2 so targets never go below a safe baseline.
 * - Protein: g/kg by goal; fat: 27 % of energy; carbohydrate: the remainder.
 * - Water: 35 ml/kg + 500 ml per hour of training; steps 8 000 default.
 * User overrides always win.
 */
export function computeTargets(p: Profile, dayType: DayType, trainingMin: number): ComputedTargets {
  const notes: string[] = [];
  const bmr = bmrMifflin(p);
  let kcal: number;
  let basis: ComputedTargets['basis'] = 'personalized';
  const minor = isMinor(p);
  let goalFactor = GOAL_FACTOR[p.goal];
  if (minor && goalFactor < 1) {
    goalFactor = 1;
    notes.push('Under 18: energy targets support growth and training, with no deficit applied.');
  }
  if (bmr) {
    kcal = bmr * ACTIVITY_FACTORS[p.activityLevel] * goalFactor;
    if (p.athleteMode) kcal *= dayType === 'training' ? 1.1 : 0.92;
    if (!minor && p.goal === 'lose') kcal = Math.max(kcal, bmr * 1.2);
  } else {
    basis = 'default';
    kcal = minor ? 2600 : 2400;
    notes.push('Add age, height and weight for a personalized energy target.');
  }
  if (minor && bmr) kcal = Math.max(kcal, bmr * ACTIVITY_FACTORS[p.activityLevel]);

  const weight = p.weightKg;
  let protein = weight ? weight * PROTEIN_G_PER_KG[p.goal] : (kcal * 0.22) / 4;
  let fat = (kcal * 0.27) / 9;
  let carbs = Math.max(0, (kcal - protein * 4 - fat * 9) / 4);
  const waterMl = Math.round(((weight ?? 70) * 35 + (trainingMin / 60) * 500) / 50) * 50;

  const o: Targets = p.targetOverrides ?? {};
  if (o.kcal) {
    // Under 18: a custom energy target can never sit below estimated maintenance (no deficit).
    const floor = minor && bmr ? bmr * ACTIVITY_FACTORS[p.activityLevel] : minor ? 2000 : 0;
    if (o.kcal < floor) notes.push('Your custom energy target was raised to maintenance because you are under 18.');
    kcal = Math.max(o.kcal, floor);
  }
  if (o.protein) protein = o.protein;
  if (o.fat) fat = o.fat;
  if (o.carbs) carbs = o.carbs;
  else if (o.kcal || o.protein || o.fat) carbs = Math.max(0, (kcal - protein * 4 - fat * 9) / 4);

  return {
    kcal: Math.round(kcal),
    protein: Math.round(protein),
    carbs: Math.round(carbs),
    fat: Math.round(fat),
    waterMl: o.waterMl ?? waterMl,
    steps: o.steps ?? 8000,
    basis,
    notes,
  };
}
