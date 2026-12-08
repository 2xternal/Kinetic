import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { ChevronLeft, X, Minus, Plus } from 'lucide-react';
import { useNav } from '../router';
import type { DataSource } from '../types';

export function Segmented<T extends string>({ value, options, onChange, label }: {
  value: T; options: { value: T; label: string }[]; onChange(v: T): void; label: string;
}) {
  // Arrow keys move the selection, as in a native segmented control / radio group.
  const onKey = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const i = options.findIndex((o) => o.value === value);
    const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    const next = options[(i + d + options.length) % options.length];
    onChange(next.value);
    requestAnimationFrame(() => (e.currentTarget?.querySelector('[aria-checked="true"]') as HTMLElement | null)?.focus());
  };
  return (
    <div className="seg" role="radiogroup" aria-label={label} onKeyDown={onKey}>
      {options.map((o) => (
        <button key={o.value} type="button" role="radio" aria-checked={o.value === value} tabIndex={o.value === value ? 0 : -1} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange(v: boolean): void; label: string }) {
  return (
    <label className="toggle">
      <input type="checkbox" role="switch" checked={checked} aria-label={label} onChange={(e) => onChange(e.target.checked)} />
      <span />
    </label>
  );
}

export function Stepper({ value, onChange, step = 1, min = 0, max = 9999, label }: {
  value: number; onChange(v: number): void; step?: number; min?: number; max?: number; label: string;
}) {
  const [text, setText] = useState(String(value));
  useEffect(() => setText(String(+value.toFixed(2))), [value]);
  const clamp = (v: number) => Math.min(max, Math.max(min, +v.toFixed(2)));
  return (
    <div className="stepper">
      <button type="button" aria-label={`Decrease ${label}`} onClick={() => onChange(clamp(value - step))} disabled={value - step < min}><Minus size={18} /></button>
      <input
        aria-label={label}
        inputMode="decimal"
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          const v = parseFloat(e.target.value.replace(',', '.'));
          if (Number.isFinite(v) && v >= min && v <= max) onChange(v);
        }}
        onBlur={() => setText(String(+value.toFixed(2)))}
      />
      <button type="button" aria-label={`Increase ${label}`} onClick={() => onChange(clamp(value + step))}><Plus size={18} /></button>
    </div>
  );
}

/** Numeric input that validates on change and reports `undefined` for empty optional values. */
/**
 * Numeric input that validates on change. An empty or invalid entry reports `undefined` to the parent, so an
 * out-of-range value can never be saved silently; `onValidityChange` lets a form disable its submit button.
 */
export function NumberField({ label, value, onChange, unit, min = 0, max = 100000, optional, hint, step, id, onValidityChange }: {
  label: string; value: number | undefined; onChange(v: number | undefined): void; unit?: string; min?: number; max?: number;
  optional?: boolean; hint?: string; step?: number; id?: string; onValidityChange?(valid: boolean): void;
}) {
  const autoId = useId();
  const fid = id ?? autoId;
  const [text, setText] = useState(value === undefined ? '' : String(value));
  const [err, setErr] = useState<string | null>(null);
  const last = useRef(value);
  useEffect(() => {
    if (value !== last.current) {
      setText(value === undefined ? '' : String(+value.toFixed(2)));
      last.current = value;
    }
  }, [value]);
  return (
    <label className="field" htmlFor={fid}>
      <span>{label}{optional && <span className="faint"> · optional</span>}</span>
      <div className={unit ? 'input-unit' : undefined}>
        <input
          id={fid}
          className="input num"
          inputMode="decimal"
          step={step}
          value={text}
          aria-invalid={!!err}
          aria-describedby={err ? `${fid}-err` : undefined}
          onChange={(e) => {
            const t = e.target.value;
            setText(t);
            const fail = (msg: string | null) => {
              setErr(msg);
              last.current = undefined;
              onChange(undefined);
              onValidityChange?.(msg === null);
            };
            if (t.trim() === '') return fail(optional ? null : 'Required');
            const v = Number(t.trim().replace(',', '.'));
            if (!Number.isFinite(v)) return fail('Enter a number');
            if (v < min || v > max) return fail(`Enter a value from ${min.toLocaleString()} to ${max.toLocaleString()}`);
            setErr(null);
            last.current = v;
            onChange(v);
            onValidityChange?.(true);
          }}
        />
        {unit && <em>{unit}</em>}
      </div>
      {err ? <span id={`${fid}-err`} className="err" role="alert">{err}</span> : hint ? <span className="hint">{hint}</span> : null}
    </label>
  );
}

export function TextField({ label, value, onChange, placeholder, optional, maxLength = 80 }: {
  label: string; value: string; onChange(v: string): void; placeholder?: string; optional?: boolean; maxLength?: number;
}) {
  const id = useId();
  return (
    <label className="field" htmlFor={id}>
      <span>{label}{optional && <span className="faint"> · optional</span>}</span>
      <input id={id} className="input" value={value} maxLength={maxLength} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}

export function Sheet({ title, onClose, children, full, actions }: { title: string; onClose(): void; children: ReactNode; full?: boolean; actions?: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (document.querySelector('.dialog')) return; // a confirm dialog on top handles its own keys
      if (e.key === 'Escape') return onClose();
      if (e.key === 'Tab') trapFocus(e, ref.current);
    };
    document.addEventListener('keydown', onKey);
    const o = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = o;
      prev?.focus?.();
    };
  }, [onClose]);
  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`sheet${full ? ' full' : ''}`} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={ref}>
        <div className="grabber" />
        <div className="sheet-h">
          <h2>{title}</h2>
          {actions}
          <button className="icon-btn filled" style={{ width: 32, height: 32 }} onClick={onClose} aria-label="Close"><X size={18} /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Confirm({ title, body, confirmLabel, danger, onConfirm, onCancel, children }: {
  title: string; body: string; confirmLabel: string; danger?: boolean; onConfirm(): void; onCancel(): void; children?: ReactNode;
}) {
  const btn = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    btn.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') return onCancel();
      if (e.key === 'Tab') trapFocus(e, btn.current?.closest('.dialog') as HTMLElement | null);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onCancel]);
  return (
    <div className="overlay dialog-wrap" onMouseDown={(e) => e.target === e.currentTarget && onCancel()}>
      <div className="dialog" role="alertdialog" aria-modal="true" aria-label={title}>
        <h2>{title}</h2>
        <p>{body}</p>
        {children}
        <div className="grid2">
          <button className="btn" ref={btn} onClick={onCancel}>Cancel</button>
          <button className={`btn ${danger ? 'danger solid' : 'primary'}`} onClick={onConfirm}>{confirmLabel}</button>
        </div>
      </div>
    </div>
  );
}

export function BackBar({ title, right }: { title: string; right?: ReactNode }) {
  const pop = useNav((s) => s.pop);
  return (
    <div className="backbar">
      <button className="icon-btn" onClick={pop} aria-label="Back"><ChevronLeft size={26} /></button>
      <h1 style={right ? { paddingRight: 0 } : undefined}>{title}</h1>
      {right}
    </div>
  );
}

export function Empty({ icon, title, body, action }: { icon: ReactNode; title: string; body?: string; action?: ReactNode }) {
  return (
    <div className="empty">
      {icon}
      <b>{title}</b>
      {body && <span style={{ fontSize: 14, maxWidth: 300 }}>{body}</span>}
      {action}
    </div>
  );
}

const SOURCE_LABEL: Record<DataSource | 'estimate' | 'none', string> = {
  manual: 'Manual', apple_health: 'Apple Health', garmin: 'Garmin', demo: 'Demo', estimate: 'Estimated', none: 'No data',
};
export function SourceBadge({ source, simulates }: { source: DataSource | 'estimate' | 'none'; simulates?: string }) {
  if (source === 'demo') {
    const of = simulates === 'garmin' ? ' · Garmin' : simulates === 'apple_health' ? ' · Apple Health' : '';
    return <span className="badge demo" title="Simulated data from demonstration mode">Simulated{of}</span>;
  }
  // Estimates are outlined; recorded values (device or manual) are solid, so the two are never confused.
  return <span className={`badge${source === 'estimate' || source === 'none' ? ' est' : ''}`} title={source === 'estimate' ? 'Calculated estimate, not a measurement' : 'Recorded value'}>{SOURCE_LABEL[source]}</span>;
}

export function Meter({ value, max, color, label }: { value: number; max: number; color?: string; label: string }) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0;
  return (
    <div className="meter" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuenow={Math.round(value)} aria-valuemax={Math.round(max)}>
      <i style={{ width: `${pct}%`, background: color }} />
    </div>
  );
}

/** Keep keyboard focus inside an open sheet or dialog. */
function trapFocus(e: KeyboardEvent, root: HTMLElement | null) {
  if (!root) return;
  const items = [...root.querySelectorAll<HTMLElement>('button:not([disabled]), [href], input:not([disabled]), select, textarea, summary, [tabindex]:not([tabindex="-1"])')]
    .filter((el) => el.offsetParent !== null);
  if (!items.length) return;
  const first = items[0], last = items[items.length - 1];
  const active = document.activeElement;
  if (e.shiftKey && (active === first || !root.contains(active))) { e.preventDefault(); last.focus(); }
  else if (!e.shiftKey && (active === last || !root.contains(active))) { e.preventDefault(); first.focus(); }
}
