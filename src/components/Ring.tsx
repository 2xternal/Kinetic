import { useEffect, useState, type ReactNode } from 'react';

/** Animated progress ring. Values above max draw a second lap with a darker overlay. */
export function Ring({ value, max, size = 64, stroke = 8, color = 'var(--accent)', children, label }: {
  value: number; max: number; size?: number; stroke?: number; color?: string; children?: ReactNode; label: string;
}) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const id = requestAnimationFrame(() => setShown(value));
    return () => cancelAnimationFrame(id);
  }, [value]);
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const frac = max > 0 ? shown / max : 0;
  const lap1 = Math.min(1, frac);
  const over = Math.max(0, Math.min(1, frac - 1));
  return (
    <div style={{ position: 'relative', width: size, height: size, flexShrink: 0 }} role="img" aria-label={label}>
      <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }}>
        <circle className="ring-track" cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} />
        <circle className="ring-arc" cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - lap1)} />
        {over > 0 && (
          <circle className="ring-arc" cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round"
            strokeDasharray={c} strokeDashoffset={c * (1 - over)} style={{ filter: 'brightness(.7)' }} />
        )}
      </svg>
      {children && <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', textAlign: 'center' }}>{children}</div>}
    </div>
  );
}

/** Concentric rings, outermost first. */
export function RingStack({ rings, size = 150, stroke = 13, gap = 3, children }: {
  rings: { value: number; max: number; color: string; label: string }[]; size?: number; stroke?: number; gap?: number; children?: ReactNode;
}) {
  return (
    <div style={{ position: 'relative', width: size, height: size, flexShrink: 0 }}>
      {rings.map((r, i) => {
        const s = size - i * 2 * (stroke + gap);
        return (
          <div key={r.label} style={{ position: 'absolute', left: (size - s) / 2, top: (size - s) / 2 }}>
            <Ring value={r.value} max={r.max} size={s} stroke={stroke} color={r.color} label={`${r.label}: ${Math.round(r.value)} of ${Math.round(r.max)}`} />
          </div>
        );
      })}
      {children && <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', textAlign: 'center' }}>{children}</div>}
    </div>
  );
}
