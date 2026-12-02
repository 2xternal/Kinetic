import { describe, expect, it } from 'vitest';
import { isSameSession, mergeWorkouts, upsertDaily } from '../src/lib/dedupe';
import { generateDemo } from '../src/services/integrations/demo';
import { defaultProfile } from '../src/store/useStore';
import type { Workout } from '../src/types';

const base: Workout = { id: 'a', date: '2026-01-05', start: '2026-01-05T07:00:00.000Z', durationMin: 60, type: 'swim', intensity: 'hard', kcal: 500, source: 'garmin', externalId: 'g1' };

describe('wearable de-duplication', () => {
  it('detects overlapping sessions of the same sport', () => {
    expect(isSameSession(base, { ...base, start: '2026-01-05T07:03:00.000Z', durationMin: 58 })).toBe(true);
    expect(isSameSession(base, { ...base, start: '2026-01-05T17:00:00.000Z' })).toBe(false);
    expect(isSameSession(base, { ...base, type: 'run' })).toBe(false);
  });

  it('updates in place when the same record is re-synced', () => {
    const r = mergeWorkouts([base], [{ ...base, id: 'new', kcal: 520 }]);
    expect(r.workouts).toHaveLength(1);
    expect(r.workouts[0]).toMatchObject({ id: 'a', kcal: 520 });
    expect(r.updated).toBe(1);
  });

  it('keeps one record when two sources report the same session', () => {
    const apple: Workout = { ...base, id: 'b', source: 'apple_health', externalId: 'hk1', start: '2026-01-05T07:02:00.000Z', kcal: 480 };
    const r = mergeWorkouts([apple], [base], ['manual', 'garmin', 'apple_health', 'demo']);
    expect(r.workouts).toHaveLength(1);
    expect(r.workouts[0].source).toBe('garmin');
    expect(r.skippedDuplicates).toBe(1);
  });

  it('daily summaries are replaced per source, not added', () => {
    const d = upsertDaily([{ date: 'x', source: 'garmin', steps: 100 }], [{ date: 'x', source: 'garmin', steps: 5000 }, { date: 'x', source: 'apple_health', steps: 4800 }]);
    expect(d).toHaveLength(2);
    expect(d.find((m) => m.source === 'garmin')!.steps).toBe(5000);
  });

  it('demo data is always labeled as simulated and re-syncs without duplicates', () => {
    const p = { ...defaultProfile(), sport: 'swimming' as const, weightKg: 70, age: 20, heightCm: 180 };
    const g = generateDemo('garmin', p, '2026-01-05', '2026-01-18');
    const a = generateDemo('apple_health', p, '2026-01-05', '2026-01-18');
    expect([...g.workouts, ...a.workouts, ...g.daily, ...a.daily].every((r) => r.source === 'demo' && r.simulates)).toBe(true);
    const first = mergeWorkouts([], g.workouts);
    const again = mergeWorkouts(first.workouts, generateDemo('garmin', p, '2026-01-05', '2026-01-18').workouts);
    expect(again.workouts).toHaveLength(first.workouts.length);
    const both = mergeWorkouts(first.workouts, a.workouts);
    expect(both.workouts).toHaveLength(first.workouts.length);
    expect(both.skippedDuplicates).toBe(a.workouts.length);
  });
});
