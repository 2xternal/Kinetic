import { useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import type { Intensity, Workout, WorkoutType } from '../../types';
import { useStore } from '../../store/useStore';
import { estimateWorkoutKcal } from '../../lib/energy';
import { displayToKm, distUnit } from './units';
import { kmToDisplay } from '../../lib/units';
import { Confirm, NumberField, Segmented, Sheet } from '../../components/ui';
import { WORKOUT_META, INTENSITY_LABEL } from './meta';
import { fromKey } from '../../lib/dates';

/** Add or edit a training session. Calories are estimated from METs until the user overrides them. */
export function WorkoutSheet({ date, workout, onClose }: { date: string; workout?: Workout; onClose(): void }) {
  const { addWorkout, updateWorkout, deleteWorkout, profile } = useStore();
  const u = profile.units;
  const readOnly = workout && workout.source !== 'manual';
  const initTime = workout ? new Date(workout.start).toTimeString().slice(0, 5) : new Date().toTimeString().slice(0, 5);
  const [type, setType] = useState<WorkoutType>(workout?.type ?? (profile.sport === 'swimming' ? 'swim' : profile.sport === 'cycling' ? 'cycle' : profile.sport === 'strength' ? 'strength' : 'run'));
  const [intensity, setIntensity] = useState<Intensity>(workout?.intensity ?? 'moderate');
  const [time, setTime] = useState(initTime);
  const [duration, setDuration] = useState<number | undefined>(workout?.durationMin ?? 60);
  const [distance, setDistance] = useState<number | undefined>(workout?.distanceKm ? +kmToDisplay(workout.distanceKm, u).toFixed(2) : undefined);
  const [avgHr, setAvgHr] = useState<number | undefined>(workout?.avgHr);
  const [kcal, setKcal] = useState<number | undefined>(workout?.kcal);
  const [kcalTouched, setKcalTouched] = useState(!!workout);
  const [notes, setNotes] = useState(workout?.notes ?? '');
  const [error, setError] = useState<string | null>(null);
  const [confirm, setConfirm] = useState(false);

  useEffect(() => {
    if (!kcalTouched && duration) setKcal(estimateWorkoutKcal(type, intensity, duration, profile.weightKg));
  }, [type, intensity, duration, kcalTouched, profile.weightKg]);

  const submit = () => {
    if (!duration || duration <= 0 || duration > 1440) return setError('Duration must be between 1 and 1440 minutes.');
    if (!/^\d{2}:\d{2}$/.test(time)) return setError('Enter a start time.');
    const [h, m] = time.split(':').map(Number);
    const start = fromKey(date);
    start.setHours(h, m, 0, 0);
    const data = {
      date, type, intensity, durationMin: duration, start: start.toISOString(),
      kcal: Math.round(kcal ?? 0), distanceKm: distance ? displayToKm(distance, u) : undefined, avgHr, notes: notes.trim() || undefined,
    };
    if (workout) { updateWorkout(workout.id, data); useStore.getState().toast('Workout updated'); }
    else addWorkout(data);
    onClose();
  };

  return (
    <Sheet title={workout ? (readOnly ? 'Session' : 'Edit session') : 'Log session'} onClose={onClose}>
      <form className="stack" style={{ gap: 14 }} onSubmit={(e) => { e.preventDefault(); submit(); }} noValidate>
        {readOnly && <div className="demo-banner" style={workout?.source === 'demo' ? undefined : { color: 'var(--ink-2)', background: 'var(--card-2)', borderColor: 'var(--line)' }}>
          {workout?.source === 'demo' ? 'Simulated session from demo mode. Read-only.' : 'Imported from a connected device. Edit it at the source.'}</div>}
        <fieldset disabled={readOnly} style={{ border: 0, padding: 0, margin: 0, display: 'grid', gap: 14 }}>
          <div className="chips" role="group" aria-label="Sport">
            {(Object.keys(WORKOUT_META) as WorkoutType[]).map((t) => (
              <button type="button" key={t} className="chip" aria-pressed={type === t} onClick={() => setType(t)}>{WORKOUT_META[t].icon(15)}{WORKOUT_META[t].label}</button>
            ))}
          </div>
          <div className="field"><span>Intensity</span>
            <Segmented<Intensity> label="Intensity" value={intensity} onChange={setIntensity} options={(Object.keys(INTENSITY_LABEL) as Intensity[]).map((i) => ({ value: i, label: INTENSITY_LABEL[i] }))} />
          </div>
          <div className="grid2">
            <label className="field"><span>Start time</span><input className="input" type="time" value={time} onChange={(e) => setTime(e.target.value)} /></label>
            <NumberField label="Duration" unit="min" value={duration} onChange={setDuration} min={1} max={1440} />
            <NumberField label="Distance" unit={type === 'swim' && u === 'metric' ? 'km' : distUnit(u)} value={distance} onChange={setDistance} optional max={1000} />
            <NumberField label="Avg heart rate" unit="bpm" value={avgHr} onChange={setAvgHr} optional min={30} max={230} />
          </div>
          <NumberField label="Active calories" unit="kcal" value={kcal} onChange={(v) => { setKcalTouched(true); setKcal(v); }} max={10000}
            hint={kcalTouched ? 'Entered by you' : 'Estimated from sport, intensity, duration and body weight (MET method). Edit if your device reports a value.'} />
          <label className="field"><span>Notes <span className="faint">· optional</span></span><textarea className="input" maxLength={500} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="e.g. 10 × 100 m threshold" /></label>
        </fieldset>
        {error && <div className="err" role="alert">{error}</div>}
        {!readOnly && <button className="btn primary block" type="submit">{workout ? 'Save changes' : 'Add session'}</button>}
        {workout && <button type="button" className="btn danger block" onClick={() => setConfirm(true)}><Trash2 size={16} /> Delete session</button>}
      </form>
      {confirm && workout && (
        <Confirm title="Delete this session?" body={readOnly ? 'It may be imported again on the next sync.' : 'This cannot be undone after the undo prompt closes.'} confirmLabel="Delete" danger
          onCancel={() => setConfirm(false)} onConfirm={() => { deleteWorkout(workout.id); onClose(); }} />
      )}
    </Sheet>
  );
}
