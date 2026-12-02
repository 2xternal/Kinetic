import type { ActivityLevel, Goal, Sex, Sport } from '../../types';

export const SPORTS: { value: Sport; label: string }[] = [
  { value: 'swimming', label: 'Swimming' }, { value: 'running', label: 'Running' }, { value: 'cycling', label: 'Cycling' },
  { value: 'triathlon', label: 'Triathlon' }, { value: 'strength', label: 'Strength / power' }, { value: 'team', label: 'Team sport' }, { value: 'other', label: 'Other' },
];
export const ACTIVITY: { value: ActivityLevel; label: string; desc: string }[] = [
  { value: 'sedentary', label: 'Mostly seated', desc: 'Desk day, little training' },
  { value: 'light', label: 'Lightly active', desc: '1–3 sessions a week' },
  { value: 'moderate', label: 'Active', desc: '3–5 sessions a week' },
  { value: 'very', label: 'Very active', desc: '6–7 sessions a week' },
  { value: 'extreme', label: 'Elite volume', desc: 'Twice-daily training' },
];
export const GOALS: { value: Goal; label: string; desc: string; adultOnly?: boolean }[] = [
  { value: 'performance', label: 'Fuel performance', desc: 'Eat to train and recover well' },
  { value: 'maintain', label: 'Maintain', desc: 'Keep energy balanced' },
  { value: 'gain', label: 'Build muscle', desc: 'Small surplus with high protein' },
  { value: 'lose', label: 'Lose fat gradually', desc: 'Moderate deficit, protein kept high', adultOnly: true },
];
export const SEXES: { value: Sex; label: string }[] = [
  { value: 'female', label: 'Female' }, { value: 'male', label: 'Male' }, { value: 'unspecified', label: 'Prefer not to say' },
];
export const DIETS = ['Vegetarian', 'Vegan', 'Pescatarian', 'Halal', 'Kosher', 'Gluten-free', 'Dairy-free', 'Nut allergy', 'Low FODMAP'];
