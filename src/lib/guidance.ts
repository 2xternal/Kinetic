import type { Sport } from '../types';

/**
 * Educational, sport-specific fueling notes. Sources: ACSM/AND/DC joint position stand "Nutrition and Athletic
 * Performance" (Thomas et al., 2016); IOC consensus statement on sports nutrition (Maughan et al., 2018);
 * ACSM position stand on exercise and fluid replacement (Sawka et al., 2007); ISSN position stand on protein (2017).
 * General guidance only, never a prescription.
 */
export const SPORT_GUIDANCE: Record<Sport, { title: string; points: string[] }> = {
  swimming: { title: 'Swimming', points: [
    'Early sessions: a small, easily digested carbohydrate snack (a banana, toast or a cereal bar) before the water if you can tolerate it.',
    'You still sweat in the pool. Keep a bottle on deck and drink between sets.',
    'With two sessions in a day, start refuelling with carbohydrate and protein soon after the first one.',
    'At meets, plan small snacks and fluids between heats rather than one large meal.',
  ] },
  running: { title: 'Running', points: [
    'Choose lower-fibre, lower-fat foods in the hours before hard runs to limit stomach upset.',
    'For runs longer than about 90 minutes, practise taking 30–60 g of carbohydrate per hour.',
    'Iron and calcium deserve attention in distance runners; ask a professional if you feel unusually tired.',
  ] },
  cycling: { title: 'Cycling', points: [
    'Long rides: 30–60 g of carbohydrate per hour, and up to 90 g for very long events if practised in training.',
    'Drink to limit large sweat losses, especially in heat.',
    'Carbohydrate and protein after long rides help the next day’s training.',
  ] },
  triathlon: { title: 'Triathlon', points: [
    'Practise race-day fuelling in training: what you eat on the bike sets up the run.',
    'Spread carbohydrate across the day on heavy training days.',
    'Plan fluids and electrolytes for each leg.',
  ] },
  strength: { title: 'Strength and power', points: [
    'Spread protein across 3–5 meals, about 0.3 g/kg each, including after training.',
    'Carbohydrate still matters for high-volume sessions.',
    'Fuel around training rather than training on empty.',
  ] },
  team: { title: 'Team sports', points: [
    'A carbohydrate-based meal 3–4 hours before matches supports repeated sprints.',
    'Use half-time and breaks for fluids and, in long matches, some carbohydrate.',
    'Refuel after matches, especially in tournaments with several games.',
  ] },
  other: { title: 'General', points: [
    'Match carbohydrate to how much and how hard you train.',
    'Include protein at each meal and after training.',
    'Drink regularly and check your urine colour as a simple hydration guide.',
  ] },
};

export interface PlanStep { when: string; what: string }

/** Competition-day fuelling and hydration plan scaled to body weight where known. */
export function competitionPlan(weightKg: number | undefined, eventTime?: string): PlanStep[] {
  const g = (lo: number, hi: number, unit = 'g') => (weightKg ? `about ${Math.round(lo * weightKg)}–${Math.round(hi * weightKg)} ${unit}` : `${lo}–${hi} ${unit}/kg`);
  const at = (h: number) => {
    if (!eventTime || !/^\d{2}:\d{2}$/.test(eventTime)) return `${h} h before`;
    const [hh, mm] = eventTime.split(':').map(Number);
    const t = hh * 60 + mm - h * 60;
    if (t < 0) return `${h} h before`;
    return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
  };
  return [
    { when: 'Day before', what: 'Carbohydrate-rich meals you know well. For events longer than 90 minutes, athletes often increase carbohydrate over the previous 36–48 hours.' },
    { when: at(4), what: `Drink ${g(5, 7, 'ml')} of fluid (5–7 ml/kg) so there is time to pass any excess.` },
    { when: at(3), what: `Pre-event meal with ${g(1, 3)} of carbohydrate (1–3 g/kg), low in fat and fibre, foods you have tried in training.` },
    { when: at(1), what: 'Optional small snack (fruit, cereal bar or sports drink) and a few sips of water.' },
    { when: 'During', what: 'Events over 60 minutes: 30–60 g of carbohydrate per hour. Between heats: small snacks and fluids.' },
    { when: 'After', what: `Carbohydrate (${g(1, 1.2)} in the first hour, 1–1.2 g/kg) and protein (${weightKg ? `about ${Math.round(0.3 * weightKg)} g` : '0.3 g/kg'}), plus fluids.` },
  ];
}
