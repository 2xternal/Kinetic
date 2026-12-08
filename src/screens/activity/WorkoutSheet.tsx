import { useEffect, useState } from 'react';
import { Trash2, Trophy } from 'lucide-react';
import type { Intensity, PlannedSession, PoolLength, SwimStroke, Workout, WorkoutType } from '../../types';
import { useStore } from '../../store/useStore';
import { estimateWorkoutKcal, swimPacePer100 } from '../../lib/energy';
import { displayToKm, distUnit } from './units';
import { kmToDisplay } from '../../lib/units';
import { Confirm, NumberField, Segmented, Sheet } from '../../components/ui';
import { WORKOUT_META, WORKOUT_TYPES, INTENSITY_LABEL, STROKE_LABEL, POOL_LABEL, formatPace } from './meta';
import { fromKey } from '../../lib/dates';

const M_PER_YD = 0.9144;

export function defaultWorkoutType(sport: string): WorkoutType {
  return sport === 'swimming' ? 'swim' : sport === 'cycling' ? 'cycle' : sport === 'strength' ? 'strength' : sport === 'team' ? 'team' : 'run';
}

/**
 * Add or edit a training session. Calories are estimated from METs until the user overrides them.
 * Swims record distance in metres (yards in imperial), pool length, stroke and pace per 100.
 */
export function WorkoutSheet({ date, workout, plan, onClose }: { date: string; workout?: Workout; plan?: PlannedSession; onClose(): void }) {
  const { addWorkout, updateWorkout, deleteWorkout, profile, settings } = useStore();
  const u = profile.units;
  const readOnly = workout && workout.source !== 'manual';
  const initTime = workout ? new Date(workout.start).toTimeString().slice(0, 5) : plan?.time ?? new Date().toTimeString().slice(0, 5);
  const [type, setType] = useState<WorkoutType>(workout?.type ?? plan?.type ?? defaultWorkoutType(profile.sport));
  const [intensity, setIntensity] = useState<Intensity>(workout?.intensity ?? plan?.intensity ?? 'moderate');
  const [kind, setKind] = useState<'training' | 'race'>(workout?.kind ?? 'training');
  const [time, setTime] = useState(initTime);
  const [duration, setDuration] = useState<number | undefined>(workout?.durationMin ?? plan?.durationMin ?? 60);
  const swimUnit = u === 'metric' ? 'm' : 'yd';
  const toSwimDisplay = (km: number) => Math.round(u === 'metric' ? km * 1000 : (km * 1000) / M_PER_YD);
  const [distance, setDistance] = useState<number | undefined>(() => {
    if (!workout?.distanceKm) return undefined;
    return workout.type === 'swim' ? toSwimDisplay(workout.distanceKm) : +kmToDisplay(workout.distanceKm, u).toFixed(2);
  });
  const [pool, setPool] = useState<PoolLength>(workout?.pool ?? (u === 'metric' ? '25m' : '25yd'));
  const [stroke, setStroke] = useState<SwimStroke>(workout?.stroke ?? 'freestyle');
  const [avgHr, setAvgHr] = useState<number | undefined>(workout?.avgHr);
  const [rpe, setRpe] = useState<number | undefined>(workout?.rpe);
  const [kcal, setKcal] = useState<number | undefined>(workout?.kcal);
  const [kcalTouched, setKcalTouched] = useState(!!workout);
  const [notes, setNotes] = useState(workout?.notes ?? plan?.notes ?? '');
  const [error, setError] = useState<string | null>(null);
  const [confirm, setConfirm] = useState(false);
  const isSwim = type === 'swim';

  useEffect(() => {
    if (!kcalTouched && duration) setKcal(estimateWorkoutKcal(type, intensity, duration, profile.weightKg));
  }, [type, intensity, duration, kcalTouched, profile.weightKg]);

  // Switching sport converts a typed distance between swim units (m/yd) and km/mi so the number stays meaningful.
  const changeType = (t: WorkoutType) => {
    if (distance !== undefined && (t === 'swim') !== isSwim) {
      const km = isSwim ? (u === 'metric' ? distance / 1000 : (distance * M_PER_YD) / 1000) : displayToKm(distance, u);
      setDistance(t === 'swim' ? toSwimDisplay(km) : +kmToDisplay(km, u).toFixed(2));
    }
    setType(t);
  };
  const distanceKm = distance === undefined ? undefined : isSwim ? (u === 'metric' ? distance / 1000 : (distance * M_PER_YD) / 1000) : displayToKm(distance, u);
  const pace = isSwim && duration ? swimPacePer100(distanceKm, duration) : undefined;
  const paceText = pace ? formatPace(u === 'metric' ? pace : pace * M_PER_YD) : null;

  const submit = () => {
    if (!duration || duration <= 0 || duration > 1440) return setError('Duration must be between 1 and 1440 minutes.');
    if (!/^\d{2}:\d{2}$/.test(time)) return setError('Enter a start time.');
    if (isSwim && pace !== undefined && pace < 45) return setError('That pace is faster than any recorded swim. Check the distance and duration.');
    const [h, m] = time.split(':').map(Number);
    const start = fromKey(date);
    start.setHours(h, m, 0, 0);
    const data = {
      date, type, intensity, durationMin: duration, start: start.toISOString(), kind,
      kcal: Math.max(0, Math.round(kcal ?? 0)), distanceKm, avgHr, rpe,
      pool: isSwim ? pool : undefined, stroke: isSwim ? stroke : undefined,
      notes: notes.trim() || undefined, plannedId: plan?.id ?? workout?.plannedId,
    };
    if (workout) { updateWorkout(workout.id, data); useStore.getState().toast('Session updated'); }
    else addWorkout(data);
    onClose();
  };

  return (
    <Sheet title={workout ? (readOnly ? 'Session' : 'Edit session') : plan ? 'Complete planned session' : 'Log session'} onClose={onClose}>
      <form className="stack" style={{ gap: 14 }} onSubmit={(e) => { e.preventDefault(); submit(); }} noValidate>
        {readOnly && <div className="demo-banner" style={workout?.source === 'demo' ? undefined : { color: 'var(--ink-2)', background: 'var(--card-2)', borderColor: 'var(--line)' }}>
          {workout?.source === 'demo' ? 'Simulated session from demo mode. Read-only.' : 'Imported from a connected device. Edit it at the source.'}</div>}
        <fieldset disabled={readOnly} style={{ border: 0, padding: 0, margin: 0, display: 'grid', gap: 14 }}>
          <div className="chips" role="group" aria-label="Sport">
            {WORKOUT_TYPES.map((t) => (
              <button type="button" key={t} className="chip" aria-pressed={type === t} onClick={() => changeType(t)}>{WORKOUT_META[t].icon(15)}{WORKOUT_META[t].label}</button>
            ))}
          </div>
          <div className="grid2">
            <div className="field"><span>Session</span>
              <Segmented<'training' | 'race'> label="Session kind" value={kind} onChange={setKind} options={[{ value: 'training', label: 'Training' }, { value: 'race', label: 'Race' }]} /></div>
            <div className="field"><span>Intensity</span>
              <select className="input" value={intensity} onChange={(e) => setIntensity(e.target.value as Intensity)} aria-label="Intensity">
                {(Object.keys(INTENSITY_LABEL) as Intensity[]).map((i) => <option key={i} value={i}>{INTENSITY_LABEL[i]}</option>)}
              </select></div>
          </div>
          <div className="grid2">
            <label className="field"><span>Start time</span><input className="input" type="time" value={time} onChange={(e) => setTime(e.target.value)} /></label>
            <NumberField label="Duration" unit="min" value={duration} onChange={setDuration} min={1} max={1440} />
            <NumberField label="Distance" unit={isSwim ? swimUnit : distUnit(u)} value={distance} onChange={setDistance} optional max={isSwim ? 30000 : 1000} />
            <NumberField label="Effort (RPE)" unit="/10" value={rpe} onChange={setRpe} optional min={1} max={10} hint="1 very easy · 10 maximal" />
          </div>
          {isSwim && (
            <div className="grid2">
              <label className="field"><span>Pool</span>
                <select className="input" value={pool} onChange={(e) => setPool(e.target.value as PoolLength)}>
                  {(Object.keys(POOL_LABEL) as PoolLength[]).map((p) => <option key={p} value={p}>{POOL_LABEL[p]}</option>)}
                </select></label>
              <label className="field"><span>Main stroke</span>
                <select className="input" value={stroke} onChange={(e) => setStroke(e.target.value as SwimStroke)}>
                  {(Object.keys(STROKE_LABEL) as SwimStroke[]).map((p) => <option key={p} value={p}>{STROKE_LABEL[p]}</option>)}
                </select></label>
              <div className="callout" style={{ gridColumn: '1 / -1' }} aria-live="polite">
                {paceText ? <>Average pace <b className="num" style={{ color: 'var(--ink)' }}>{paceText}</b> per 100 {swimUnit}</> : 'Enter distance and duration to see your pace per 100.'}
              </div>
            </div>
          )}
          <div className="grid2">
            <NumberField label="Avg heart rate" unit="bpm" value={avgHr} onChange={setAvgHr} optional min={30} max={230} />
            {!settings.hideCalories && (
              <NumberField label="Active calories" unit="kcal" value={kcal} onChange={(v) => { setKcalTouched(true); setKcal(v); }} max={10000}
                hint={kcalTouched ? 'Entered by you' : 'Estimated (MET method)'} />
            )}
          </div>
          <label className="field"><span>Notes <span className="faint">· optional</span></span><textarea className="input" maxLength={500} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder={isSwim ? 'e.g. 10 × 100 m threshold on 1:45' : 'e.g. 5 × 1 km at threshold'} /></label>
          {kind === 'race' && <div className="hint row" style={{ gap: 6 }}><Trophy size={14} /> Races count as training sessions and appear in your competition history.</div>}
        </fieldset>
        {error && <div className="err" role="alert">{error}</div>}
        {!readOnly && <button className="btn primary block" type="submit">{workout ? 'Save changes' : 'Add session'}</button>}
        {workout && <button type="button" className="btn danger block" onClick={() => setConfirm(true)}><Trash2 size={16} /> Delete session</button>}
      </form>
      {confirm && workout && (
        <Confirm title="Delete this session?" body={readOnly ? 'It may be imported again on the next sync.' : 'You can undo this for a few seconds afterwards.'} confirmLabel="Delete" danger
          onCancel={() => setConfirm(false)} onConfirm={() => { deleteWorkout(workout.id); onClose(); }} />
      )}
    </Sheet>
  );
}
