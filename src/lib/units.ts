import type { Units } from '../types';

export const KG_PER_LB = 0.45359237;
export const CM_PER_IN = 2.54;
export const ML_PER_FLOZ = 29.5735;
export const KM_PER_MI = 1.609344;

export const kgToDisplay = (kg: number, u: Units) => (u === 'metric' ? kg : kg / KG_PER_LB);
export const displayToKg = (v: number, u: Units) => (u === 'metric' ? v : v * KG_PER_LB);
export const weightUnit = (u: Units) => (u === 'metric' ? 'kg' : 'lb');

export const mlToDisplay = (ml: number, u: Units) => (u === 'metric' ? ml : ml / ML_PER_FLOZ);
export const volUnit = (u: Units) => (u === 'metric' ? 'ml' : 'fl oz');
export function formatVolume(ml: number, u: Units): string {
  if (u === 'imperial') return `${Math.round(ml / ML_PER_FLOZ)} fl oz`;
  return ml >= 1000 ? `${(ml / 1000).toFixed(ml % 1000 === 0 ? 0 : 1)} L` : `${Math.round(ml)} ml`;
}

export const kmToDisplay = (km: number, u: Units) => (u === 'metric' ? km : km / KM_PER_MI);
export const distUnit = (u: Units) => (u === 'metric' ? 'km' : 'mi');

export function cmToFtIn(cm: number): { ft: number; inch: number } {
  const total = cm / CM_PER_IN;
  let ft = Math.floor(total / 12);
  let inch = Math.round(total - ft * 12);
  if (inch === 12) { ft += 1; inch = 0; }
  return { ft, inch };
}
export const ftInToCm = (ft: number, inch: number) => (ft * 12 + inch) * CM_PER_IN;

export function formatHeight(cm: number, u: Units): string {
  if (u === 'metric') return `${Math.round(cm)} cm`;
  const { ft, inch } = cmToFtIn(cm);
  return `${ft}′ ${inch}″`;
}

export const fmt = (n: number, dp = 0) =>
  n.toLocaleString(undefined, { maximumFractionDigits: dp, minimumFractionDigits: 0 });
