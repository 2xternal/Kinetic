import type { DailyMetrics, Intensity, Profile, WearableId, Workout, WorkoutType } from '../../types';
import { addDays, fromKey, keysBetween, todayKey } from '../../lib/dates';
import { estimateWorkoutKcal, bmrMifflin } from '../../lib/energy';
import type { SyncPayload } from './types';

/**
 * Demonstration data generator. Every record it creates has source "demo" and `simulates` set,
 * so the UI can label it as simulated. It never writes source "apple_health" or "garmin".
 * Output is deterministic per date, so re-syncing produces the same externalIds (and no duplicates).
 * Both simulated wearables describe the *same* sessions with slightly different timings and calories,
 * which exercises cross-source de-duplication exactly as two real devices would.
 */
function rng(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}
const hash = (str: string) => [...str].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 7) >>> 0;

const PLANS: Record<string, WorkoutType[][]> = {
  // Mon..Sun session plans
  swimming: [['swim', 'strength'], ['swim'], ['swim', 'swim'], [], ['swim', 'strength'], ['swim'], []],
  running: [['run'], ['run', 'strength'], ['run'], [], ['run'], ['run'], []],
  cycling: [['cycle'], ['cycle', 'strength'], ['cycle'], [], ['cycle'], ['cycle'], []],
  triathlon: [['swim', 'run'], ['cycle'], ['swim', 'strength'], [], ['run'], ['cycle', 'run'], ['swim']],
  strength: [['strength'], ['run'], ['strength'], [], ['strength'], ['cycle'], []],
  default: [['run'], ['strength'], [], ['cycle'], ['strength'], ['swim'], []],
};

export function generateDemo(device: WearableId, profile: Profile, from: string, until = todayKey()): SyncPayload {
  const weight = profile.weightKg ?? 70;
  const bmr = bmrMifflin(profile) ?? 1650;
  const plan = PLANS[profile.sport] ?? PLANS.default;
  const daily: DailyMetrics[] = [];
  const workouts: Workout[] = [];
  const today = todayKey();
  const nowFrac = Math.min(1, (new Date().getHours() * 60 + new Date().getMinutes()) / 1440);

  for (const date of keysBetween(from, until)) {
    const day = fromKey(date);
    const r = rng(hash(date + profile.sport));
    const dev = rng(hash(date + device));
    const dow = (day.getDay() + 6) % 7;
    const sessions = plan[dow];
    const isToday = date === today;
    const frac = isToday ? nowFrac : 1;
    let activeFromWorkouts = 0;

    sessions.forEach((type, i) => {
      const startHour = i === 0 ? 6 + Math.floor(r() * 2) : 17 + Math.floor(r() * 2);
      if (isToday && startHour + 1 > new Date().getHours()) return; // not done yet
      const intensity: Intensity = (['easy', 'moderate', 'moderate', 'hard', 'hard', 'max'] as Intensity[])[Math.floor(r() * 6)];
      const durationMin = type === 'strength' ? 45 + Math.round(r() * 30) : 50 + Math.round(r() * 55);
      const offsetMin = device === 'garmin' ? 0 : Math.round(dev() * 3); // devices start recording at slightly different times
      const start = new Date(day);
      start.setHours(startHour, Math.round(r() * 20) + offsetMin, 0, 0);
      const base = estimateWorkoutKcal(type, intensity, durationMin, weight);
      const kcal = Math.round(base * (0.93 + dev() * 0.14));
      activeFromWorkouts += kcal;
      const distanceKm =
        type === 'swim' ? +(durationMin * 0.045 + r()).toFixed(1)
        : type === 'run' ? +(durationMin / 5.3).toFixed(1)
        : type === 'cycle' ? +(durationMin / 2.1).toFixed(1)
        : undefined;
      workouts.push({
        id: `demo-${device}-${date}-${i}`,
        externalId: `demo-${device}-${date}-${i}`,
        date,
        start: start.toISOString(),
        durationMin: durationMin - (device === 'garmin' ? 0 : offsetMin),
        type,
        intensity,
        kcal,
        distanceKm,
        avgHr: 120 + Math.round(r() * 45),
        source: 'demo',
        simulates: device,
      });
    });

    const training = sessions.length > 0;
    const steps = Math.round((training ? 9000 : 6500) * (0.75 + r() * 0.5) * frac);
    const neat = steps * 0.04 * (weight / 70);
    const sleepMin = 390 + Math.round(r() * 110);
    const hrv = Math.round(58 + r() * 30 - (training ? 4 : 0));
    const restingHr = Math.round(50 + r() * 8);
    daily.push({
      date,
      source: 'demo',
      simulates: device,
      restingKcal: Math.round(bmr * (0.97 + dev() * 0.06) * frac),
      activeKcal: Math.round(neat + activeFromWorkouts),
      steps,
      restingHr,
      avgHr: restingHr + 22 + Math.round(r() * 10),
      hrv,
      sleepMin,
      recovery: Math.max(10, Math.min(99, Math.round(35 + (hrv - 55) * 1.1 + (sleepMin - 420) / 6 + r() * 12))),
    });
  }
  return { daily, workouts };
}

export const demoStartDate = (days = 60) => addDays(todayKey(), -(days - 1));
