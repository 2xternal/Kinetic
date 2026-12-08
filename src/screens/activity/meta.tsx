import { Waves, Footprints, Bike, Dumbbell, Activity, Sailboat, Users, Zap } from 'lucide-react';
import type { WorkoutType, Intensity, SwimStroke, PoolLength } from '../../types';

/** One icon and colour per sport, used everywhere a session appears. */
export const WORKOUT_META: Record<WorkoutType, { label: string; color: string; icon: (s: number) => JSX.Element }> = {
  swim: { label: 'Swim', color: 'var(--carbs)', icon: (s) => <Waves size={s} /> },
  run: { label: 'Run', color: 'var(--energy)', icon: (s) => <Footprints size={s} /> },
  cycle: { label: 'Ride', color: 'var(--good)', icon: (s) => <Bike size={s} /> },
  strength: { label: 'Strength', color: 'var(--protein)', icon: (s) => <Dumbbell size={s} /> },
  row: { label: 'Row', color: 'var(--water)', icon: (s) => <Sailboat size={s} /> },
  team: { label: 'Team sport', color: 'var(--fat)', icon: (s) => <Users size={s} /> },
  hiit: { label: 'HIIT', color: 'var(--danger)', icon: (s) => <Zap size={s} /> },
  other: { label: 'Other', color: 'var(--ink-2)', icon: (s) => <Activity size={s} /> },
};
export const WORKOUT_TYPES = Object.keys(WORKOUT_META) as WorkoutType[];

export const INTENSITY_LABEL: Record<Intensity, string> = { easy: 'Easy', moderate: 'Moderate', hard: 'Hard', max: 'Max' };

export const STROKE_LABEL: Record<SwimStroke, string> = {
  freestyle: 'Freestyle', backstroke: 'Backstroke', breaststroke: 'Breaststroke', butterfly: 'Butterfly', im: 'IM', mixed: 'Mixed', kick_drill: 'Kick / drill',
};
export const POOL_LABEL: Record<PoolLength, string> = { '25m': '25 m', '50m': '50 m', '25yd': '25 yd', open_water: 'Open water' };

/** Format seconds per 100 m as m:ss. */
export function formatPace(secPer100: number | undefined): string | null {
  if (!secPer100 || !Number.isFinite(secPer100)) return null;
  const m = Math.floor(secPer100 / 60), s = Math.round(secPer100 % 60);
  return s === 60 ? `${m + 1}:00` : `${m}:${String(s).padStart(2, '0')}`;
}
