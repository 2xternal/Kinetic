// Core domain types for Kinetic. All energy values are kcal, masses are grams,
// volumes are millilitres, distances are kilometres, body mass is kilograms.

export type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snack' | 'pre_workout' | 'post_workout';
export type Units = 'metric' | 'imperial';
export type ThemePref = 'system' | 'light' | 'dark';
export type Sex = 'male' | 'female' | 'unspecified';
export type Sport = 'swimming' | 'running' | 'cycling' | 'triathlon' | 'strength' | 'team' | 'other';
export type WorkoutType = 'swim' | 'run' | 'cycle' | 'strength' | 'row' | 'team' | 'hiit' | 'other';
export type SwimStroke = 'freestyle' | 'backstroke' | 'breaststroke' | 'butterfly' | 'im' | 'mixed' | 'kick_drill';
export type PoolLength = '25m' | '50m' | '25yd' | 'open_water';
export type Intensity = 'easy' | 'moderate' | 'hard' | 'max';
export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'very' | 'extreme';
export type Goal = 'performance' | 'maintain' | 'gain' | 'lose';
export type DataSource = 'manual' | 'apple_health' | 'garmin' | 'demo';
export type WearableId = 'apple_health' | 'garmin';

export interface Nutrients {
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber?: number;
  sugar?: number;
  satFat?: number;
  sodium?: number; // mg
  potassium?: number; // mg
  calcium?: number; // mg
  iron?: number; // mg
  vitC?: number; // mg
}

export interface Serving {
  label: string;
  grams: number;
}

export type FoodSource = 'usda' | 'off' | 'custom' | 'recipe';

export interface Food {
  id: string;
  name: string;
  brand?: string;
  /** Nutrients per 100 g (or 100 ml for liquids, treated as grams). */
  per100: Nutrients;
  servings: Serving[];
  source: FoodSource;
  barcode?: string;
  category?: string;
}

export interface LoggedItem {
  food: Food;
  servingLabel: string;
  servingGrams: number;
  quantity: number;
}

export interface FoodEntry extends LoggedItem {
  id: string;
  date: string; // YYYY-MM-DD
  meal: MealType;
  createdAt: number;
  /** Simulated entry created by demo mode. */
  demo?: boolean;
}

export interface SavedMeal {
  id: string;
  name: string;
  items: LoggedItem[];
  createdAt: number;
}

export interface Workout {
  id: string;
  date: string;
  start: string; // ISO timestamp
  durationMin: number;
  type: WorkoutType;
  intensity: Intensity;
  kcal: number;
  distanceKm?: number;
  avgHr?: number;
  /** Session rating of perceived exertion, CR-10 scale (1–10). */
  rpe?: number;
  /** Training session or race/competition. */
  kind?: 'training' | 'race';
  pool?: PoolLength;
  stroke?: SwimStroke;
  /** Planned session this workout completes, if any. */
  plannedId?: string;
  notes?: string;
  source: DataSource;
  externalId?: string;
  /** For demo records only: which wearable the simulation imitates. */
  simulates?: WearableId;
}

/** One source's daily summary, e.g. Garmin's resting kcal and steps for a date. */
export interface DailyMetrics {
  date: string;
  source: DataSource;
  restingKcal?: number;
  activeKcal?: number;
  steps?: number;
  restingHr?: number;
  avgHr?: number;
  hrv?: number; // ms (RMSSD or SDNN as reported)
  sleepMin?: number;
  recovery?: number; // 0-100
  simulates?: WearableId;
}

export interface WaterEntry {
  id: string;
  date: string;
  ml: number;
  createdAt: number;
  demo?: boolean;
}

export interface WeightEntry {
  date: string;
  kg: number;
  /** Simulated weigh-in created by demo mode. */
  demo?: boolean;
}

export interface Targets {
  kcal?: number;
  protein?: number;
  carbs?: number;
  fat?: number;
  waterMl?: number;
  steps?: number;
}

export interface Profile {
  name: string;
  age?: number;
  heightCm?: number;
  weightKg?: number;
  sex: Sex;
  sport: Sport;
  activityLevel: ActivityLevel;
  trainingDaysPerWeek: number;
  goal: Goal;
  dietPrefs: string[];
  units: Units;
  wearables: WearableId[];
  athleteMode: boolean;
  trackMicros: boolean;
  targetOverrides: Targets;
  /** Small square profile photo as a data URL, stored only on this device. */
  avatar?: string;
}

export interface Settings {
  theme: ThemePref;
  notifications: { meals: boolean; hydration: boolean; sync: boolean; weekly: boolean };
  privacy: { storeHeartRate: boolean; storeSleep: boolean };
  demoMode: boolean;
  sourcePriority: DataSource[];
  /** Hide calorie numbers, energy balance and body weight across the app. */
  hideCalories: boolean;
  dashboard: DashboardCard[];
  lastExportAt?: number;
}

export interface Connection {
  id: WearableId;
  status: 'disconnected' | 'connected' | 'demo' | 'error';
  lastSync?: number;
  permissions: string[];
  error?: string;
}

export type DayType = 'training' | 'rest' | 'competition';

/** A training session scheduled for the future (or today, not yet done). Planned sessions never count as energy burned. */
export interface PlannedSession {
  id: string;
  date: string;
  time?: string; // HH:MM local
  type: WorkoutType;
  durationMin: number;
  intensity: Intensity;
  notes?: string;
  /** Set when a logged workout completes this plan. */
  doneWorkoutId?: string;
  createdAt: number;
}

export interface ChecklistItem { id: string; text: string; done: boolean }

export interface Competition {
  id: string;
  name: string;
  date: string;
  time?: string;
  location?: string;
  events?: string;
  notes?: string;
  checklist: ChecklistItem[];
  createdAt: number;
}

export type DashboardCardId = 'energy' | 'macros' | 'quicklog' | 'daily' | 'training' | 'recovery' | 'upcoming' | 'insights' | 'week' | 'recent';
export interface DashboardCard { id: DashboardCardId; visible: boolean }
