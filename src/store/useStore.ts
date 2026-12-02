import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type {
  Connection, DailyMetrics, DayType, Food, FoodEntry, LoggedItem, MealType, Profile, SavedMeal, Settings,
  WaterEntry, WearableId, WeightEntry, Workout,
} from '../types';
import { safeStorage } from './storage';
import { uid } from '../lib/id';
import { addDays, todayKey } from '../lib/dates';
import { mergeWorkouts, upsertDaily, type MergeResult } from '../lib/dedupe';
import { recipeToFood } from '../lib/nutrition';
import { generateDemo, demoStartDate } from '../services/integrations/demo';
import { generateDemoMeals } from './demoMeals';
import { appleHealth } from '../services/integrations/appleHealth';
import { garmin } from '../services/integrations/garmin';
import type { PermissionKey } from '../services/integrations/types';
import { DEFAULT_PRIORITY } from '../lib/energy';
import { useNav } from '../router';

export const providers = { apple_health: appleHealth, garmin };

export const defaultProfile = (): Profile => ({
  name: '',
  sex: 'unspecified',
  sport: 'running',
  activityLevel: 'moderate',
  trainingDaysPerWeek: 4,
  goal: 'performance',
  dietPrefs: [],
  units: 'metric',
  wearables: [],
  athleteMode: true,
  trackMicros: false,
  targetOverrides: {},
});

export const defaultSettings = (): Settings => ({
  theme: 'system',
  notifications: { meals: false, hydration: false, sync: true, weekly: true },
  privacy: { storeHeartRate: true, storeSleep: true },
  demoMode: false,
  sourcePriority: DEFAULT_PRIORITY,
});

const defaultConnections = (): Record<WearableId, Connection> => ({
  apple_health: { id: 'apple_health', status: 'disconnected', permissions: [] },
  garmin: { id: 'garmin', status: 'disconnected', permissions: [] },
});

export interface Toast {
  id: string;
  message: string;
  undo?: () => void;
}

interface Data {
  onboarded: boolean;
  profile: Profile;
  settings: Settings;
  customFoods: Food[];
  favorites: string[];
  entries: FoodEntry[];
  savedMeals: SavedMeal[];
  workouts: Workout[];
  daily: DailyMetrics[];
  water: WaterEntry[];
  weights: WeightEntry[];
  dayTypes: Record<string, DayType>;
  connections: Record<WearableId, Connection>;
}

interface UI {
  selectedDate: string;
  toasts: Toast[];
  syncing: Partial<Record<WearableId, boolean>>;
}

interface Actions {
  setDate(d: string): void;
  toast(message: string, undo?: () => void): void;
  dismissToast(id: string): void;
  completeOnboarding(p: Partial<Profile>, withDemo: boolean): void;
  updateProfile(p: Partial<Profile>): void;
  updateSettings(s: Partial<Settings>): void;

  addEntries(date: string, meal: MealType, items: LoggedItem[]): void;
  updateEntry(id: string, patch: Partial<FoodEntry>): void;
  deleteEntry(id: string): void;
  duplicateEntry(id: string, toDate?: string, toMeal?: MealType): void;
  copyMeal(fromDate: string, meal: MealType, toDate: string): number;
  toggleFavorite(foodId: string): void;

  saveCustomFood(f: Omit<Food, 'id' | 'source'> & { id?: string }): Food;
  deleteCustomFood(id: string): void;
  saveMeal(name: string, items: LoggedItem[]): void;
  deleteSavedMeal(id: string): void;
  createRecipe(name: string, items: LoggedItem[], portions: number): Food;

  addWorkout(w: Omit<Workout, 'id' | 'source'>): MergeResult;
  updateWorkout(id: string, patch: Partial<Workout>): void;
  deleteWorkout(id: string): void;
  setManualDaily(date: string, patch: Omit<Partial<DailyMetrics>, 'date' | 'source'>): void;

  addWater(date: string, ml: number): void;
  removeWater(id: string): void;
  addWeight(date: string, kg: number): void;
  deleteWeight(date: string): void;
  setDayType(date: string, t: DayType | null): void;

  connect(id: WearableId, permissions: PermissionKey[]): Promise<void>;
  connectDemo(id: WearableId, permissions: PermissionKey[]): void;
  disconnect(id: WearableId, removeData: boolean): void;
  sync(id: WearableId): Promise<MergeResult | null>;
  clearDemoData(): void;

  importData(json: string): void;
  exportData(): string;
  resetAll(): void;
}

export type State = Data & UI & Actions;

const initialData = (): Data => ({
  onboarded: false,
  profile: defaultProfile(),
  settings: defaultSettings(),
  customFoods: [],
  favorites: [],
  entries: [],
  savedMeals: [],
  workouts: [],
  daily: [],
  water: [],
  weights: [],
  dayTypes: {},
  connections: defaultConnections(),
});

const DATA_KEYS = Object.keys(initialData()) as (keyof Data)[];

export const useStore = create<State>()(
  persist(
    (set, get) => ({
      ...initialData(),
      selectedDate: todayKey(),
      toasts: [],
      syncing: {},

      setDate: (d) => set({ selectedDate: d }),
      toast(message, undo) {
        const id = uid('t');
        set((s) => ({ toasts: [...s.toasts.slice(-2), { id, message, undo }] }));
        setTimeout(() => get().dismissToast(id), undo ? 6000 : 3200);
      },
      dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),

      completeOnboarding(p, withDemo) {
        set({ onboarded: true });
        get().updateProfile(p);
        if (withDemo) {
          for (const w of (['garmin', 'apple_health'] as WearableId[])) {
            get().connectDemo(w, ['energy', 'steps', 'heart', 'hrv', 'workouts', 'sleep', 'recovery']);
          }
          const from = demoStartDate(60);
          const today = todayKey();
          const weight = get().profile.weightKg;
          set((s) => ({
            entries: [...s.entries, ...generateDemoMeals(from, today, today)],
            water: [
              ...s.water,
              ...Array.from({ length: 60 }, (_, i) => ({
                id: `demo-water-${i}`,
                date: addDays(today, -i),
                ml: i === 0 ? 1250 : 2250 + ((i * 37) % 9) * 150,
                createdAt: Date.now(),
                demo: true,
              })),
            ],
            // Demo weigh-ins are flagged and never overwrite a real weigh-in on the same date.
            weights: weight
              ? [
                  ...s.weights,
                  ...Array.from({ length: 9 }, (_, i) => ({ date: addDays(today, -i * 7), kg: +(weight + Math.sin(i) * 0.6 + i * 0.12).toFixed(1), demo: true }))
                    .filter((d) => !s.weights.some((w) => w.date === d.date)),
                ]
              : s.weights,
          }));
        }
      },
      updateProfile: (p) =>
        set((s) => {
          const next = { ...s.profile, ...p };
          // Safeguard: a user under 18 can never keep a weight-loss goal.
          if (typeof next.age === 'number' && next.age < 18 && next.goal === 'lose') next.goal = 'performance';
          return { profile: next };
        }),
      updateSettings: (p) => set((s) => ({ settings: { ...s.settings, ...p } })),

      addEntries(date, meal, items) {
        const now = Date.now();
        const created = items.map((i, n) => ({ ...i, id: uid('e'), date, meal, createdAt: now + n }));
        set((s) => ({ entries: [...s.entries, ...created] }));
        get().toast(items.length === 1 ? `Added ${items[0].food.name}` : `Added ${items.length} items`, () =>
          set((s) => ({ entries: s.entries.filter((e) => !created.some((c) => c.id === e.id)) })),
        );
      },
      updateEntry: (id, patch) => set((s) => ({ entries: s.entries.map((e) => (e.id === id ? { ...e, ...patch } : e)) })),
      deleteEntry(id) {
        const e = get().entries.find((x) => x.id === id);
        if (!e) return;
        set((s) => ({ entries: s.entries.filter((x) => x.id !== id) }));
        get().toast(`Deleted ${e.food.name}`, () => set((s) => ({ entries: [...s.entries, e] })));
      },
      duplicateEntry(id, toDate, toMeal) {
        const e = get().entries.find((x) => x.id === id);
        if (!e) return;
        const copy: FoodEntry = { ...e, id: uid('e'), date: toDate ?? e.date, meal: toMeal ?? e.meal, createdAt: Date.now(), demo: undefined };
        set((s) => ({ entries: [...s.entries, copy] }));
        get().toast(`Duplicated ${e.food.name}`);
      },
      copyMeal(fromDate, meal, toDate) {
        const src = get().entries.filter((e) => e.date === fromDate && e.meal === meal);
        const now = Date.now();
        const copies = src.map((e, i) => ({ ...e, id: uid('e'), date: toDate, createdAt: now + i, demo: undefined }));
        set((s) => ({ entries: [...s.entries, ...copies] }));
        return copies.length;
      },
      toggleFavorite: (foodId) =>
        set((s) => ({ favorites: s.favorites.includes(foodId) ? s.favorites.filter((f) => f !== foodId) : [...s.favorites, foodId] })),

      saveCustomFood(f) {
        const food: Food = { ...f, id: f.id ?? uid('custom'), source: 'custom' };
        set((s) => ({ customFoods: [...s.customFoods.filter((x) => x.id !== food.id), food] }));
        return food;
      },
      deleteCustomFood: (id) => set((s) => ({ customFoods: s.customFoods.filter((f) => f.id !== id) })),
      saveMeal(name, items) {
        set((s) => ({ savedMeals: [...s.savedMeals, { id: uid('m'), name, items, createdAt: Date.now() }] }));
        get().toast(`Saved meal “${name}”`);
      },
      deleteSavedMeal: (id) => set((s) => ({ savedMeals: s.savedMeals.filter((m) => m.id !== id) })),
      createRecipe(name, items, portions) {
        const food = recipeToFood(name, items, portions, uid('recipe'));
        set((s) => ({ customFoods: [...s.customFoods, food] }));
        get().toast(`Recipe “${name}” created`);
        return food;
      },

      addWorkout(w) {
        const workout: Workout = { ...w, id: uid('w'), source: 'manual' };
        const res = mergeWorkouts(get().workouts, [workout], get().settings.sourcePriority);
        set({ workouts: res.workouts });
        get().toast(res.skippedDuplicates ? 'This session matches one already recorded. Kept the existing record.' : 'Workout added');
        return res;
      },
      updateWorkout: (id, patch) => set((s) => ({ workouts: s.workouts.map((w) => (w.id === id ? { ...w, ...patch } : w)) })),
      deleteWorkout(id) {
        const w = get().workouts.find((x) => x.id === id);
        if (!w) return;
        set((s) => ({ workouts: s.workouts.filter((x) => x.id !== id) }));
        get().toast('Workout deleted', () => set((s) => ({ workouts: [...s.workouts, w] })));
      },
      setManualDaily(date, patch) {
        set((s) => ({ daily: upsertDaily(s.daily, [{ date, source: 'manual', ...patch }]) }));
      },

      addWater(date, ml) {
        const e = { id: uid('h2o'), date, ml, createdAt: Date.now() };
        set((s) => ({ water: [...s.water, e] }));
      },
      removeWater: (id) => set((s) => ({ water: s.water.filter((w) => w.id !== id) })),
      addWeight: (date, kg) => {
        if (!(kg >= 20 && kg <= 320)) throw new Error('Weight must be between 20 and 320 kg');
        set((s) => ({ weights: [...s.weights.filter((w) => w.date !== date), { date, kg }] }));
      },
      deleteWeight: (date) => set((s) => ({ weights: s.weights.filter((w) => w.date !== date) })),
      setDayType: (date, t) =>
        set((s) => {
          const next = { ...s.dayTypes };
          if (t) next[date] = t;
          else delete next[date];
          return { dayTypes: next };
        }),

      async connect(id, permissions) {
        const p = providers[id];
        try {
          if (!p.isAvailable()) throw new Error(p.unavailableReason);
          const granted = await p.requestPermissions(permissions);
          set((s) => ({ connections: { ...s.connections, [id]: { id, status: 'connected', permissions: granted } } }));
          await get().sync(id);
        } catch (e) {
          set((s) => ({ connections: { ...s.connections, [id]: { ...s.connections[id], status: 'error', error: (e as Error).message } } }));
          throw e;
        }
      },
      connectDemo(id, permissions) {
        set((s) => ({
          settings: { ...s.settings, demoMode: true },
          connections: { ...s.connections, [id]: { id, status: 'demo', permissions, lastSync: undefined, error: undefined } },
        }));
        const payload = generateDemo(id, get().profile, demoStartDate(60));
        applyPayload(set, get, payload, id);
      },
      disconnect(id, removeData) {
        set((s) => {
          const conn = s.connections[id];
          const wasDemo = conn.status === 'demo';
          const match = (r: { source: string; simulates?: string }) => (wasDemo ? r.source === 'demo' && r.simulates === id : r.source === id);
          return {
            connections: { ...s.connections, [id]: { id, status: 'disconnected', permissions: [] } },
            workouts: removeData ? s.workouts.filter((w) => !match(w)) : s.workouts,
            daily: removeData ? s.daily.filter((d) => !match(d)) : s.daily,
          };
        });
      },
      async sync(id) {
        const conn = get().connections[id];
        if (conn.status === 'disconnected') return null;
        set((s) => ({ syncing: { ...s.syncing, [id]: true } }));
        try {
          const since = addDays(todayKey(), -6);
          if (conn.status === 'demo') {
            await new Promise((r) => setTimeout(r, 700));
            const res = applyPayload(set, get, generateDemo(id, get().profile, since), id);
            get().toast(`Demo sync: ${res.added} new, ${res.updated} updated, ${res.skippedDuplicates} duplicates skipped`);
            return res;
          }
          const payload = await providers[id].fetch(since, todayKey());
          const res = applyPayload(set, get, payload, id);
          get().toast(`Synced: ${res.added} new, ${res.skippedDuplicates} duplicates skipped`);
          return res;
        } catch (e) {
          set((s) => ({ connections: { ...s.connections, [id]: { ...s.connections[id], status: 'error', error: (e as Error).message } } }));
          get().toast(`Sync failed: ${(e as Error).message}`);
          return null;
        } finally {
          set((s) => ({ syncing: { ...s.syncing, [id]: false } }));
        }
      },
      clearDemoData() {
        set((s) => ({
          workouts: s.workouts.filter((w) => w.source !== 'demo'),
          daily: s.daily.filter((d) => d.source !== 'demo'),
          entries: s.entries.filter((e) => !e.demo),
          water: s.water.filter((w) => !w.demo),
          weights: s.weights.filter((w) => !w.demo),
          settings: { ...s.settings, demoMode: false },
          connections: Object.fromEntries(
            Object.entries(s.connections).map(([k, c]) => [k, c.status === 'demo' ? { id: c.id, status: 'disconnected', permissions: [] } : c]),
          ) as Record<WearableId, Connection>,
        }));
        get().toast('Demo data removed');
      },

      exportData() {
        const s = get();
        const data: Partial<Data> = {};
        for (const k of DATA_KEYS) (data as Record<string, unknown>)[k] = s[k];
        return JSON.stringify({ app: 'kinetic', version: 1, exportedAt: new Date().toISOString(), data }, null, 2);
      },
      importData(json) {
        const parsed = JSON.parse(json);
        if (parsed?.app !== 'kinetic' || typeof parsed.data !== 'object') throw new Error('This file is not a Kinetic export.');
        const d = parsed.data as Partial<Data>;
        const base = initialData();
        const next: Partial<Data> = {};
        for (const k of DATA_KEYS) {
          const v = d[k];
          if (v === undefined) continue;
          if (Array.isArray(base[k]) !== Array.isArray(v)) throw new Error(`Invalid field: ${k}`);
          (next as Record<string, unknown>)[k] = v;
        }
        set({ ...base, ...next, profile: { ...base.profile, ...(next.profile ?? {}) }, settings: { ...base.settings, ...(next.settings ?? {}) } });
      },
      resetAll: () => {
        set({ ...initialData(), selectedDate: todayKey(), toasts: [] });
        // Remove the stored copy too, not just overwrite it.
        useStore.persist.clearStorage();
        // Leave no stale sub-screen behind: after onboarding again the user lands on Home.
        useNav.setState({ tab: 'home', stack: [] });
      },
    }),
    {
      name: 'kinetic-store',
      version: 1,
      storage: createJSONStorage(() => safeStorage),
      partialize: (s) => {
        const out: Partial<Data> = {};
        for (const k of DATA_KEYS) (out as Record<string, unknown>)[k] = s[k];
        return out as Data;
      },
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<Data>;
        return {
          ...current,
          ...p,
          profile: { ...current.profile, ...(p.profile ?? {}) },
          settings: { ...current.settings, ...(p.settings ?? {}) },
          connections: { ...current.connections, ...(p.connections ?? {}) },
        };
      },
    },
  ),
);

type Set = (fn: (s: State) => Partial<State>) => void;
function applyPayload(set: Set, get: () => State, payload: { daily: DailyMetrics[]; workouts: Workout[] }, id: WearableId) {
  const { privacy, sourcePriority } = get().settings;
  const daily = payload.daily.map((d) => ({
    ...d,
    restingHr: privacy.storeHeartRate ? d.restingHr : undefined,
    avgHr: privacy.storeHeartRate ? d.avgHr : undefined,
    hrv: privacy.storeHeartRate ? d.hrv : undefined,
    sleepMin: privacy.storeSleep ? d.sleepMin : undefined,
  }));
  const res = mergeWorkouts(get().workouts, payload.workouts, sourcePriority);
  set((s) => ({
    workouts: res.workouts,
    daily: upsertDaily(s.daily, daily),
    connections: { ...s.connections, [id]: { ...s.connections[id], lastSync: Date.now(), error: undefined } },
  }));
  return res;
}
