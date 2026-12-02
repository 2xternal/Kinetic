import type { DailyMetrics, Workout, WearableId } from '../../types';

/** The data types Kinetic reads. Mapped to HealthKit identifiers / Garmin Health API summaries in each adapter. */
export const HEALTH_PERMISSIONS = [
  { key: 'energy', label: 'Resting and active energy' },
  { key: 'steps', label: 'Steps' },
  { key: 'heart', label: 'Heart rate and resting heart rate' },
  { key: 'hrv', label: 'Heart rate variability' },
  { key: 'workouts', label: 'Workouts, including swimming' },
  { key: 'sleep', label: 'Sleep' },
  { key: 'recovery', label: 'Recovery metrics (Body Battery / training readiness)' },
] as const;
export type PermissionKey = (typeof HEALTH_PERMISSIONS)[number]['key'];

export interface SyncPayload {
  daily: DailyMetrics[];
  workouts: Workout[];
}

export interface HealthProvider {
  id: WearableId;
  /** Whether the real integration can run in this environment. */
  isAvailable(): boolean;
  /** Why it is unavailable, shown to the user. */
  unavailableReason: string;
  /** What's needed to enable it for real (credentials, entitlements, approval). */
  requirements: string[];
  requestPermissions(keys: PermissionKey[]): Promise<PermissionKey[]>;
  fetch(sinceDate: string, untilDate: string): Promise<SyncPayload>;
}
