import type { ActivityLevel, DailyMetrics, DataSource, DayType, Goal, Intensity, Profile, Sex, Targets, Workout, WorkoutType } from '../types';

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
  row: { easy: 4.8, moderate: 7, hard: 8.5, max: 12 },
  team: { easy: 5, moderate: 7, hard: 8, max: 10 },
  hiit: { easy: 5, moderate: 6.5, hard: 8, max: 9 },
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
/** Typical RPE (CR-10) for each intensity, used only when the athlete did not record an RPE. */
export const INTENSITY_RPE: Record<Intensity, number> = { easy: 3, moderate: 5, hard: 7, max: 9 };
/**
 * Session load in arbitrary units: session-RPE method (Foster et al., 2001) = RPE (1–10) × minutes.
 * When no RPE was recorded, the typical RPE for the chosen intensity is used.
 */
export const workoutLoad = (w: Pick<Workout, 'durationMin' | 'intensity'> & { rpe?: number }) =>
  w.durationMin * (w.rpe && w.rpe >= 1 && w.rpe <= 10 ? w.rpe : INTENSITY_RPE[w.intensity]);

/** Swim pace in seconds per 100 m, or undefined without distance. */
export function swimPacePer100(distanceKm: number | undefined, durationMin: number): number | undefined {
  if (!distanceKm || distanceKm <= 0 || !(durationMin > 0)) return undefined;
  return (durationMin * 60) / (distanceKm * 10);
}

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

export const isMinor = (p: Pick<Profile, 'age'>) => typeof p.age === 'number' && p.age < 18;

/**
 * Resting energy for young people (10–17 y): Schofield (1985) weight-based equations, which the
 * FAO/WHO/UNU expert consultation adopted for children and adolescents.
 * Males 17.686·W + 658.2, females 13.384·W + 692.6 (kcal/day). Unspecified sex uses the mean.
 */
export function bmrSchofieldYouth(p: Pick<Profile, 'weightKg' | 'sex'>): number | null {
  if (!p.weightKg) return null;
  const m = 17.686 * p.weightKg + 658.2, f = 13.384 * p.weightKg + 692.6;
  return p.sex === 'male' ? m : p.sex === 'female' ? f : (m + f) / 2;
}

/** Physical-activity coefficients of the IOM (2005) equations for 9–18 y. */
const EER_PA: Record<'male' | 'female', Record<ActivityLevel, number>> = {
  male: { sedentary: 1.0, light: 1.13, moderate: 1.26, very: 1.42, extreme: 1.42 },
  female: { sedentary: 1.0, light: 1.16, moderate: 1.31, very: 1.56, extreme: 1.56 },
};

/**
 * Estimated energy requirement for 9–18 year olds (Institute of Medicine, Dietary Reference Intakes, 2005).
 * Includes 25 kcal/day for growth. Boys: 88.5 − 61.9·age + PA·(26.7·W + 903·H) + 25.
 * Girls: 135.3 − 30.8·age + PA·(10·W + 934·H) + 25. W in kg, H in m.
 * The top IOM category is "very active", so "extreme" uses it; heavy training is handled by day-type adjustments.
 */
export function eerYouth(p: Pick<Profile, 'weightKg' | 'heightCm' | 'age' | 'sex' | 'activityLevel'>): number | null {
  if (!p.weightKg || !p.heightCm || !p.age) return null;
  const h = p.heightCm / 100;
  const boy = 88.5 - 61.9 * p.age + EER_PA.male[p.activityLevel] * (26.7 * p.weightKg + 903 * h) + 25;
  const girl = 135.3 - 30.8 * p.age + EER_PA.female[p.activityLevel] * (10 * p.weightKg + 934 * h) + 25;
  return p.sex === 'male' ? boy : p.sex === 'female' ? girl : (boy + girl) / 2;
}

export type RestingMethod = 'mifflin' | 'schofield' | 'reference';
export const RESTING_METHOD_LABEL: Record<RestingMethod, string> = {
  mifflin: 'Mifflin-St Jeor (adults)',
  schofield: 'Schofield (ages 10–17)',
  reference: 'reference values (add your details)',
};

/** Age-appropriate full-day resting energy estimate. */
export function restingEstimate(p: Pick<Profile, 'weightKg' | 'heightCm' | 'age' | 'sex'>): { kcal: number; method: RestingMethod } | null {
  if (isMinor(p)) {
    const v = bmrSchofieldYouth(p);
    return v ? { kcal: v, method: 'schofield' } : null;
  }
  const v = bmrMifflin(p);
  return v ? { kcal: v, method: 'mifflin' } : null;
}

/** Same, falling back to reference values (70 kg, 170 cm, 30 y) so expenditure is never computed from zero. */
export function restingEstimateOrReference(p: Pick<Profile, 'weightKg' | 'heightCm' | 'age' | 'sex'>): { kcal: number; method: RestingMethod } {
  return restingEstimate(p) ?? { kcal: bmrMifflin({ weightKg: 70, heightCm: 170, age: 30, sex: p.sex })!, method: 'reference' };
}

export interface DayEnergy {
  /** Resting energy so far today, or for the whole day on past days. */
  resting: number;
  /** Full-day resting energy (estimate, or the device value on completed days). */
  restingFullDay: number;
  restingSource: DataSource | 'estimate' | 'none';
  /** Active energy recorded by a device, manual entry or logged sessions; null when nothing was recorded. */
  active: number | null;
  activeSources: DataSource[];
  /** Expenditure so far (equals the full day on past days). */
  total: number;
  /** Full-day resting estimate plus activity recorded so far. */
  projected: number;
  intake: number;
  /** Intake minus expenditure so far; null when no food has been logged. */
  balance: number | null;
  /** Fraction of the day elapsed: 1 for past days. */
  elapsed: number;
}

/**
 * Energy expenditure = resting + active.
 * - Resting: the device/manual daily value when present; otherwise the age-appropriate estimate. On today's date an
 *   estimate is pro-rated by the time elapsed, so "so far" values are comparable with food eaten so far.
 *   Device values for today are already accumulated-so-far values.
 * - Active: the daily active value from the chosen source (which already includes that source's workouts), plus
 *   workouts from other sources that survived de-duplication. Manual daily active is "activity outside workouts",
 *   so manual workouts are always added. With no active data at all, active is null (unknown), not zero.
 */
export function computeDayEnergy(opts: {
  intake: number;
  hasIntake?: boolean;
  metrics: DailyMetrics[];
  workouts: Workout[];
  bmr: number | null;
  priority?: DataSource[];
  elapsed?: number;
}): DayEnergy {
  const elapsed = Math.max(0, Math.min(1, opts.elapsed ?? 1));
  const merged = mergeDailyMetrics(opts.metrics, opts.priority);
  const device = merged.restingKcal;
  let resting: number, restingFullDay: number;
  let restingSource: DayEnergy['restingSource'];
  if (device) {
    resting = device.value;
    restingFullDay = elapsed < 1 ? Math.max(device.value, opts.bmr ?? 0) : device.value;
    restingSource = device.source;
  } else if (opts.bmr) {
    resting = opts.bmr * elapsed;
    restingFullDay = opts.bmr;
    restingSource = 'estimate';
  } else {
    resting = 0; restingFullDay = 0; restingSource = 'none';
  }
  const activeSrc = merged.activeKcal?.source;
  let active: number | null = merged.activeKcal ? merged.activeKcal.value : null;
  const sources = new Set<DataSource>();
  if (activeSrc) sources.add(activeSrc);
  for (const w of opts.workouts) {
    if (activeSrc && w.source === activeSrc && activeSrc !== 'manual') continue;
    active = (active ?? 0) + w.kcal;
    sources.add(w.source);
  }
  const total = Math.round(resting + (active ?? 0));
  const hasIntake = opts.hasIntake ?? opts.intake > 0;
  return {
    resting: Math.round(resting),
    restingFullDay: Math.round(restingFullDay),
    restingSource,
    active: active === null ? null : Math.round(active),
    activeSources: [...sources],
    total,
    projected: Math.round(restingFullDay + (active ?? 0)),
    intake: Math.round(opts.intake),
    balance: hasIntake ? Math.round(opts.intake - total) : null,
    elapsed,
  };
}

export interface ComputedTargets {
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  /** Energy of the rounded macro targets (4/4/9). Equals kcal within ±2 kcal unless macros were customised. */
  macroKcal: number;
  waterMl: number;
  steps: number;
  /** Estimated maintenance need before day-type and goal adjustments. */
  maintenance: number;
  method: 'mifflin' | 'eer-youth' | 'default';
  basis: 'personalized' | 'default';
  notes: string[];
}

const GOAL_FACTOR: Record<Goal, number> = { performance: 1, maintain: 1, gain: 1.1, lose: 0.85 };
const PROTEIN_G_PER_KG: Record<Goal, number> = { performance: 1.8, maintain: 1.6, gain: 1.8, lose: 2.0 };

/**
 * Daily targets.
 * - Adults: Mifflin-St Jeor resting energy × activity factor × goal factor.
 * - Under 18: IOM (2005) estimated energy requirement for 9–18 y, which includes growth; no deficit is ever applied.
 * - Athlete mode: +10 % on training and competition days, −8 % on rest days (never below maintenance for under-18s).
 * - Adults with a deficit goal are floored at resting × 1.2.
 * - Protein g/kg by goal, fat 27 % of energy, carbohydrate the remainder. Protein and fat are rounded first and
 *   carbohydrate is computed from the rounded values, so the macro targets add up to the energy target (±2 kcal).
 * - Water: 35 ml/kg + 500 ml per hour of training (planned or completed); steps 8 000 default.
 * User overrides always win, except that an under-18 energy override is floored at maintenance.
 */
export function computeTargets(p: Profile, dayType: DayType, trainingMin: number): ComputedTargets {
  const notes: string[] = [];
  const minor = isMinor(p);
  let basis: ComputedTargets['basis'] = 'personalized';
  let method: ComputedTargets['method'];
  let maintenance: number;
  if (minor) {
    const eer = eerYouth(p);
    if (eer) { maintenance = eer; method = 'eer-youth'; }
    else { maintenance = 2600; method = 'default'; basis = 'default'; notes.push('Add height and weight for a personalized estimate.'); }
    notes.push('Under 18: estimated with equations for young people that include energy for growth. No deficit is ever applied.');
  } else {
    const bmr = bmrMifflin(p);
    if (bmr) { maintenance = bmr * ACTIVITY_FACTORS[p.activityLevel]; method = 'mifflin'; }
    else { maintenance = 2400; method = 'default'; basis = 'default'; notes.push('Add age, height and weight for a personalized energy target.'); }
  }
  const training = dayType === 'training' || dayType === 'competition';
  let kcal = maintenance * (minor ? Math.max(1, GOAL_FACTOR[p.goal]) : GOAL_FACTOR[p.goal]);
  if (p.athleteMode) kcal *= training ? 1.1 : 0.92;
  if (!minor && p.goal === 'lose') {
    const bmr = bmrMifflin(p);
    if (bmr) kcal = Math.max(kcal, bmr * 1.2);
  }
  if (minor) kcal = Math.max(kcal, maintenance);

  const o: Targets = p.targetOverrides ?? {};
  if (o.kcal) {
    const floor = minor ? maintenance : 0;
    if (o.kcal < floor) notes.push('Your custom energy target was raised to your estimated needs because you are under 18.');
    kcal = Math.max(o.kcal, floor);
  }
  kcal = Math.round(kcal);
  const weight = p.weightKg;
  const protein = Math.round(o.protein ?? (weight ? weight * PROTEIN_G_PER_KG[p.goal] : (kcal * 0.22) / 4));
  const fat = Math.round(o.fat ?? (kcal * 0.27) / 9);
  const carbs = Math.round(o.carbs ?? Math.max(0, (kcal - protein * 4 - fat * 9) / 4));
  const macroKcal = protein * 4 + carbs * 4 + fat * 9;
  // Without custom energy or carbohydrate, show the energy that the rounded macros actually add up to.
  if (!o.kcal && o.carbs === undefined && carbs > 0) kcal = macroKcal;
  const waterMl = Math.round(((weight ?? 70) * 35 + (Math.max(0, trainingMin) / 60) * 500) / 50) * 50;

  return {
    kcal, protein, carbs, fat, macroKcal,
    waterMl: o.waterMl ?? waterMl,
    steps: o.steps ?? 8000,
    maintenance: Math.round(maintenance),
    method, basis, notes,
  };
}

/**
 * Daily carbohydrate guidance in g/kg by training volume: ACSM/AND/DC joint position stand (Thomas et al., 2016).
 * Light (<1 h low intensity) 3–5, moderate (~1 h/day) 5–7, high (1–3 h/day) 6–10, very high (>4 h/day) 8–12.
 */
export function carbGuidance(trainingMin: number): { min: number; max: number; label: string } {
  if (trainingMin >= 240) return { min: 8, max: 12, label: 'Very high load (over 4 h)' };
  if (trainingMin >= 75) return { min: 6, max: 10, label: 'High load (1–3 h)' };
  if (trainingMin >= 45) return { min: 5, max: 7, label: 'Moderate load (about 1 h)' };
  return { min: 3, max: 5, label: 'Light or rest day' };
}

export const SEX_LABEL: Record<Sex, string> = { male: 'Male', female: 'Female', unspecified: 'Unspecified' };
