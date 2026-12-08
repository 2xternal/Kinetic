import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import type { Intensity, PlannedSession, WorkoutType } from '../../types';
import { useStore } from '../../store/useStore';
import { todayKey, addDays } from '../../lib/dates';
import { Confirm, NumberField, Sheet } from '../../components/ui';
import { WORKOUT_META, WORKOUT_TYPES, INTENSITY_LABEL } from './meta';
import { defaultWorkoutType } from './WorkoutSheet';

/** Schedule (or edit) an upcoming session. Planned sessions shape fueling targets but never count as energy burned. */
export function PlannedSheet({ date, plan, onClose }: { date: string; plan?: PlannedSession; onClose(): void }) {
  const { addPlanned, updatePlanned, deletePlanned, profile } = useStore();
  const today = todayKey();
  const [d, setD] = useState(plan?.date ?? (date < today ? today : date));
  const [time, setTime] = useState(plan?.time ?? '17:00');
  const [type, setType] = useState<WorkoutType>(plan?.type ?? defaultWorkoutType(profile.sport));
  const [duration, setDuration] = useState<number | undefined>(plan?.durationMin ?? 60);
  const [intensity, setIntensity] = useState<Intensity>(plan?.intensity ?? 'moderate');
  const [notes, setNotes] = useState(plan?.notes ?? '');
  const [err, setErr] = useState<string | null>(null);
  const [confirm, setConfirm] = useState(false);

  const submit = () => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return setErr('Choose a date.');
    if (d < today) return setErr('Planned sessions must be today or later. Log past sessions instead.');
    if (d > addDays(today, 366)) return setErr('Plan up to a year ahead.');
    if (!duration || duration < 1 || duration > 1440) return setErr('Duration must be between 1 and 1440 minutes.');
    const data = { date: d, time: time || undefined, type, durationMin: duration, intensity, notes: notes.trim() || undefined };
    if (plan) { updatePlanned(plan.id, data); useStore.getState().toast('Plan updated'); } else addPlanned(data);
    onClose();
  };

  return (
    <Sheet title={plan ? 'Edit planned session' : 'Plan a session'} onClose={onClose}>
      <form className="stack" style={{ gap: 14 }} noValidate onSubmit={(e) => { e.preventDefault(); submit(); }}>
        <div className="chips" role="group" aria-label="Sport">
          {WORKOUT_TYPES.map((t) => <button type="button" key={t} className="chip" aria-pressed={type === t} onClick={() => setType(t)}>{WORKOUT_META[t].icon(15)}{WORKOUT_META[t].label}</button>)}
        </div>
        <div className="grid2">
          <label className="field"><span>Date</span><input className="input" type="date" value={d} min={today} onChange={(e) => setD(e.target.value)} /></label>
          <label className="field"><span>Start time</span><input className="input" type="time" value={time} onChange={(e) => setTime(e.target.value)} /></label>
          <NumberField label="Duration" unit="min" value={duration} onChange={setDuration} min={1} max={1440} />
          <label className="field"><span>Intensity</span>
            <select className="input" value={intensity} onChange={(e) => setIntensity(e.target.value as Intensity)}>
              {(Object.keys(INTENSITY_LABEL) as Intensity[]).map((i) => <option key={i} value={i}>{INTENSITY_LABEL[i]}</option>)}
            </select></label>
        </div>
        <label className="field"><span>Notes <span className="faint">· optional</span></span><textarea className="input" maxLength={500} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="e.g. Threshold set, 4 km" /></label>
        <div className="hint">Planned sessions raise that day’s carbohydrate and fluid targets in advance. They don’t count as energy burned until you log them.</div>
        {err && <div className="err" role="alert">{err}</div>}
        <button className="btn primary block" type="submit">{plan ? 'Save plan' : 'Plan session'}</button>
        {plan && <button type="button" className="btn danger block" onClick={() => setConfirm(true)}><Trash2 size={16} /> Remove plan</button>}
      </form>
      {confirm && plan && <Confirm title="Remove this planned session?" body="You can undo this for a few seconds afterwards." confirmLabel="Remove" danger onCancel={() => setConfirm(false)} onConfirm={() => { deletePlanned(plan.id); onClose(); }} />}
    </Sheet>
  );
}
