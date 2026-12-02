import { Waves, Footprints, Bike, Dumbbell, Activity } from 'lucide-react';
import type { WorkoutType, Intensity } from '../../types';

export const WORKOUT_META: Record<WorkoutType, { label: string; color: string; icon: (s: number) => JSX.Element }> = {
  swim: { label: 'Swim', color: 'var(--water)', icon: (s) => <Waves size={s} /> },
  run: { label: 'Run', color: 'var(--energy)', icon: (s) => <Footprints size={s} /> },
  cycle: { label: 'Ride', color: 'var(--carbs)', icon: (s) => <Bike size={s} /> },
  strength: { label: 'Strength', color: 'var(--protein)', icon: (s) => <Dumbbell size={s} /> },
  other: { label: 'Other', color: 'var(--ink-2)', icon: (s) => <Activity size={s} /> },
};

export const INTENSITY_LABEL: Record<Intensity, string> = { easy: 'Easy', moderate: 'Moderate', hard: 'Hard', max: 'Max' };
