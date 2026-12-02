import { useState } from 'react';
import type { Units } from '../../types';
import { NumberField } from '../../components/ui';
import { cmToFtIn, ftInToCm, kgToDisplay, displayToKg, weightUnit } from '../../lib/units';

export function HeightField({ cm, units, onChange, onValidityChange }: { cm?: number; units: Units; onChange(cm: number | undefined): void; onValidityChange?(ok: boolean): void }) {
  const init = cm ? cmToFtIn(cm) : undefined;
  const [ft, setFt] = useState<number | undefined>(init?.ft);
  const [inch, setInch] = useState<number | undefined>(init?.inch);
  if (units === 'metric') return <NumberField label="Height" unit="cm" value={cm ? Math.round(cm) : undefined} onChange={onChange} min={90} max={250} optional onValidityChange={onValidityChange} />;
  const upd = (f?: number, i?: number) => onChange(f ? ftInToCm(f, i ?? 0) : undefined);
  return (
    <div className="grid2">
      <NumberField label="Height" unit="ft" value={ft} onChange={(v) => { setFt(v); upd(v, inch); }} min={3} max={8} optional onValidityChange={onValidityChange} />
      <NumberField label="Inches" unit="in" value={inch} onChange={(v) => { setInch(v); upd(ft, v); }} min={0} max={11} optional />
    </div>
  );
}

export function WeightField({ kg, units, onChange, onValidityChange }: { kg?: number; units: Units; onChange(kg: number | undefined): void; onValidityChange?(ok: boolean): void }) {
  return (
    <NumberField label="Body weight" unit={weightUnit(units)} value={kg ? +kgToDisplay(kg, units).toFixed(1) : undefined}
      onChange={(v) => onChange(v ? +displayToKg(v, units).toFixed(2) : undefined)} min={units === 'metric' ? 25 : 55} max={units === 'metric' ? 300 : 660} optional onValidityChange={onValidityChange}
      hint="Used for energy and protein targets. You can leave it out." />
  );
}
