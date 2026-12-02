import type { DaySummary } from '../store/selectors';
import { isMinor } from './energy';
import type { Profile } from '../types';

export interface Insight {
  id: string;
  tone: 'positive' | 'neutral' | 'attention';
  title: string;
  body: string;
}

const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

/**
 * General, non-medical fueling and recovery observations derived from recorded data only.
 * Never suggests a deficit for users under 18.
 */
export function buildInsights(today: DaySummary, week: DaySummary[], profile: Profile, isToday: boolean): Insight[] {
  const out: Insight[] = [];
  const t = today.targets;
  const logged = week.filter((d) => d.entries.length > 0);
  const minor = isMinor(profile);

  if (today.dayType === 'training' && today.entries.length > 0) {
    const carbPct = t.carbs ? today.totals.carbs / t.carbs : 0;
    if (carbPct < 0.5 && (!isToday || new Date().getHours() >= 15)) {
      out.push({ id: 'carbs', tone: 'attention', title: 'Carbohydrate is low for a training day',
        body: `${Math.round(today.totals.carbs)} g of ${t.carbs} g so far with ${Math.round(today.trainingMin)} min of training. Carbohydrate is the main fuel for hard sessions and glycogen refill.` });
    }
  }

  const posts = today.entries.filter((e) => e.meal === 'post_workout');
  if (today.workouts.length > 0 && posts.length === 0 && today.entries.length > 0) {
    out.push({ id: 'post', tone: 'neutral', title: 'No post-workout meal logged',
      body: 'Protein with carbohydrate in the hours after training supports recovery. Log one under Post-workout to compare sessions with fueling.' });
  }

  if (logged.length >= 3) {
    const p = avg(logged.map((d) => d.totals.protein));
    const target = avg(logged.map((d) => d.targets.protein));
    if (p >= target * 0.9) out.push({ id: 'protein', tone: 'positive', title: 'Protein is on track', body: `You averaged ${Math.round(p)} g a day over ${logged.length} logged days, ${Math.round((p / target) * 100)}% of target.` });
    else out.push({ id: 'protein', tone: 'attention', title: 'Protein is below target', body: `Averaging ${Math.round(p)} g against ${Math.round(target)} g. Spreading protein across 3–5 meals is an easy way to close the gap.` });

    const training = logged.filter((d) => d.dayType === 'training');
    const lowEnergy = training.filter((d) => d.energy.balance < -500).length;
    if (training.length >= 2 && lowEnergy / training.length >= 0.5) {
      out.push({ id: 'ea', tone: 'attention', title: 'Training days are under-fueled',
        body: minor
          ? `${lowEnergy} of ${training.length} training days were more than 500 kcal below expenditure. Growing athletes need to eat enough to match training. Consider talking to a sports dietitian.`
          : `${lowEnergy} of ${training.length} training days were more than 500 kcal below expenditure. Repeated large gaps can blunt adaptation and recovery.` });
    }
  }

  const hydrated = week.filter((d) => d.waterMl > 0);
  if (hydrated.length >= 3) {
    const ratio = avg(hydrated.map((d) => d.waterMl / d.targets.waterMl));
    if (ratio < 0.75) out.push({ id: 'water', tone: 'attention', title: 'Hydration is trending low', body: `Averaging ${Math.round(ratio * 100)}% of your fluid target on days you logged water.` });
  }

  const hrvDays = week.map((d) => d.merged.hrv?.value).filter((v): v is number => typeof v === 'number');
  const hrvToday = today.merged.hrv?.value;
  if (hrvToday && hrvDays.length >= 5) {
    const base = avg(hrvDays);
    const diff = (hrvToday - base) / base;
    if (diff < -0.12) out.push({ id: 'hrv', tone: 'attention', title: 'HRV is below your weekly baseline', body: `${hrvToday} ms vs ${Math.round(base)} ms average. Consider an easier session, extra carbohydrate and sleep.` });
    else if (diff > 0.08) out.push({ id: 'hrv', tone: 'positive', title: 'Recovery markers look good', body: `HRV ${hrvToday} ms is above your ${Math.round(base)} ms weekly average.` });
  }
  const sleep = today.merged.sleepMin?.value;
  if (sleep && sleep < 420) out.push({ id: 'sleep', tone: 'neutral', title: 'Short sleep last night', body: `${Math.floor(sleep / 60)} h ${sleep % 60} min. Athletes generally benefit from 8 h or more.` });

  return out.slice(0, 4);
}
