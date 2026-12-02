import type { Units } from '../../types';
import { KM_PER_MI } from '../../lib/units';
export const displayToKm = (v: number, u: Units) => (u === 'metric' ? v : v * KM_PER_MI);
export { distUnit } from '../../lib/units';
