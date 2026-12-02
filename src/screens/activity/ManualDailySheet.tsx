import { useState } from 'react';
import { useStore } from '../../store/useStore';
import { NumberField, Sheet } from '../../components/ui';

/** Manual alternative to wearable data. Saved as source "manual", which takes priority by default. */
export function ManualDailySheet({ date, onClose }: { date: string; onClose(): void }) {
  const existing = useStore((s) => s.daily.find((d) => d.date === date && d.source === 'manual'));
  const setManualDaily = useStore((s) => s.setManualDaily);
  const [v, setV] = useState({
    steps: existing?.steps, restingKcal: existing?.restingKcal, activeKcal: existing?.activeKcal,
    restingHr: existing?.restingHr, hrv: existing?.hrv, sleepH: existing?.sleepMin ? +(existing.sleepMin / 60).toFixed(2) : undefined,
  });
  const f = (k: keyof typeof v) => (x: number | undefined) => setV((p) => ({ ...p, [k]: x }));
  return (
    <Sheet title="Enter daily data" onClose={onClose}>
      <form className="stack" style={{ gap: 14 }} onSubmit={(e) => {
        e.preventDefault();
        setManualDaily(date, { steps: v.steps, restingKcal: v.restingKcal, activeKcal: v.activeKcal, restingHr: v.restingHr, hrv: v.hrv, sleepMin: v.sleepH ? Math.round(v.sleepH * 60) : undefined });
        useStore.getState().toast('Daily data saved');
        onClose();
      }}>
        <div className="hint">Manual values take priority over device data for this day. Leave a field empty to use device data or estimates.</div>
        <div className="grid2">
          <NumberField label="Steps" value={v.steps} onChange={f('steps')} optional max={150000} />
          <NumberField label="Sleep" unit="h" value={v.sleepH} onChange={f('sleepH')} optional max={24} />
          <NumberField label="Resting energy" unit="kcal" value={v.restingKcal} onChange={f('restingKcal')} optional max={6000} />
          <NumberField label="Other activity" unit="kcal" value={v.activeKcal} onChange={f('activeKcal')} optional max={10000} hint="Outside logged sessions" />
          <NumberField label="Resting HR" unit="bpm" value={v.restingHr} onChange={f('restingHr')} optional min={25} max={140} />
          <NumberField label="HRV" unit="ms" value={v.hrv} onChange={f('hrv')} optional max={300} />
        </div>
        <button className="btn primary block" type="submit">Save</button>
      </form>
    </Sheet>
  );
}
