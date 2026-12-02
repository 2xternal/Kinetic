import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';

export function useWidth<T extends HTMLElement>(): [React.RefObject<T>, number] {
  const ref = useRef<T>(null);
  const [w, setW] = useState(0);
  // Measure before the first paint so charts never draw at a guessed width (which overflowed on narrow screens).
  useLayoutEffect(() => {
    if (!ref.current) return;
    const el = ref.current;
    setW(el.clientWidth || 320);
    const measure = () => setW(el.clientWidth || 320);
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    // ResizeObserver can lag a frame behind a viewport change, so window resizes are handled too.
    window.addEventListener('resize', measure);
    return () => { ro.disconnect(); window.removeEventListener('resize', measure); };
  }, []);
  return [ref, w];
}

export interface Series { key: string; label: string; color: string }
export interface Datum { key: string; label: string; values: Record<string, number | undefined>; muted?: boolean }

function niceMax(v: number): number {
  if (v <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(v));
  const n = v / p;
  const step = n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10;
  return step * p;
}

const fmtDefault = (v: number) => Math.round(v).toLocaleString();

/** Interactive bar chart. Grouped by default, stacked when `stacked`. Tap/hover a column for values. */
export function BarChart({ data, series, height = 180, stacked, target, format = fmtDefault, onSelect, selected, legend = true, labelEvery }: {
  data: Datum[]; series: Series[]; height?: number; stacked?: boolean; target?: { value: number; label: string };
  format?: (v: number) => string; onSelect?(key: string): void; selected?: string; legend?: boolean; labelEvery?: number;
}) {
  const [ref, W] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  if (!W) return <div className="chart" ref={ref} style={{ height }} />; // first layout pass: width not measured yet
  const padL = 36, padB = 22, padT = 10, padR = 4;
  const iw = Math.max(10, W - padL - padR), ih = height - padT - padB;
  const totals = data.map((d) => stacked ? series.reduce((a, s) => a + (d.values[s.key] ?? 0), 0) : Math.max(0, ...series.map((s) => d.values[s.key] ?? 0)));
  const max = niceMax(Math.max(target?.value ?? 0, ...totals) * 1.05);
  const y = (v: number) => padT + ih - (v / max) * ih;
  const band = iw / Math.max(1, data.length);
  const bw = Math.max(2, Math.min(28, band * (stacked ? 0.62 : 0.78)));
  const every = labelEvery ?? Math.ceil(data.length / Math.max(1, Math.floor(iw / 34)));
  const hasData = totals.some((t) => t > 0);
  return (
    <div className="chart" ref={ref}>
      <svg height={height} onMouseLeave={() => setHover(null)} role="img" aria-label={`Bar chart of ${series.map((s) => s.label).join(', ')}`}>
        <g className="grid">
          {[0, 0.5, 1].map((f) => (
            <g key={f}>
              <line x1={padL} x2={W - padR} y1={y(max * f)} y2={y(max * f)} />
              <text x={padL - 6} y={y(max * f) + 4} textAnchor="end">{compact(max * f)}</text>
            </g>
          ))}
        </g>
        {data.map((d, i) => {
          const cx = padL + band * i + band / 2;
          let acc = 0;
          const dim = (hover !== null && hover !== i) || d.muted;
          return (
            <g key={d.key} opacity={dim ? 0.45 : 1} style={{ transition: 'opacity .15s' }}>
              {stacked
                ? series.map((s) => {
                    const v = d.values[s.key] ?? 0;
                    const y0 = y(acc), y1 = y(acc + v);
                    acc += v;
                    return v > 0 ? <rect key={s.key} x={cx - bw / 2} y={y1} width={bw} height={Math.max(0, y0 - y1)} fill={s.color} rx={Math.min(3, bw / 3)} /> : null;
                  })
                : series.map((s, si) => {
                    const v = d.values[s.key] ?? 0;
                    const w = bw / series.length;
                    return v > 0 ? <rect key={s.key} x={cx - bw / 2 + si * w} y={y(v)} width={Math.max(1, w - 1)} height={padT + ih - y(v)} fill={s.color} rx={Math.min(3, w / 3)} /> : null;
                  })}
              {selected === d.key && <rect x={cx - band / 2 + 1} y={padT} width={band - 2} height={ih} fill="var(--accent)" opacity={0.08} rx={6} />}
              {(i % every === 0 || data.length <= 8) && <text x={cx} y={height - 6} textAnchor="middle" style={selected === d.key ? { fill: 'var(--ink)', fontWeight: 600 } : undefined}>{d.label}</text>}
              <rect x={cx - band / 2} y={padT} width={band} height={ih + padB} fill="transparent"
                onMouseEnter={() => setHover(i)} onClick={() => { setHover(i); onSelect?.(d.key); }}
                style={{ cursor: onSelect ? 'pointer' : 'default' }} />
            </g>
          );
        })}
        {target && target.value > 0 && (
          <g>
            <line x1={padL} x2={W - padR} y1={y(target.value)} y2={y(target.value)} stroke="var(--ink-3)" strokeDasharray="3 4" />
          </g>
        )}
        {!hasData && <text x={padL + iw / 2} y={padT + ih / 2} textAnchor="middle" style={{ fontSize: 13 }}>No data recorded for this period</text>}
      </svg>
      {hover !== null && data[hover] && (
        <div className="tip" style={{ left: Math.min(W - 60, Math.max(60, padL + band * hover + band / 2)), top: padT + 6 }}>
          <b>{data[hover].label}</b>
          {series.map((s) => <div key={s.key}>{s.label}: {data[hover].values[s.key] === undefined ? '–' : format(data[hover].values[s.key]!)}</div>)}
        </div>
      )}
      {legend && (
        <div className="legend">
          {series.map((s) => <span key={s.key}><i className="dot" style={{ background: s.color }} />{s.label}</span>)}
          {target && <span><i style={{ width: 14, borderTop: '1.5px dashed var(--ink-3)' }} />{target.label}</span>}
        </div>
      )}
    </div>
  );
}

/** Interactive line chart with optional area for the first series. Missing values break the line. */
export function LineChart({ data, series, height = 170, format = fmtDefault, area, yMin, legend = true }: {
  data: Datum[]; series: Series[]; height?: number; format?: (v: number) => string; area?: boolean; yMin?: number; legend?: boolean;
}) {
  const [ref, W] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  if (!W) return <div className="chart" ref={ref} style={{ height }} />; // first layout pass: width not measured yet
  const padL = 36, padB = 22, padT = 10, padR = 8;
  const iw = Math.max(10, W - padL - padR), ih = height - padT - padB;
  const all = data.flatMap((d) => series.map((s) => d.values[s.key])).filter((v): v is number => typeof v === 'number');
  const hasData = all.length > 0;
  const lo0 = yMin ?? (hasData ? Math.min(...all) : 0);
  const hi0 = hasData ? Math.max(...all) : 1;
  const spread = Math.max(1, hi0 - lo0);
  const lo = yMin ?? Math.max(0, lo0 - spread * 0.15);
  const hi = hi0 + spread * 0.15;
  const x = (i: number) => padL + (data.length <= 1 ? iw / 2 : (i / (data.length - 1)) * iw);
  const y = (v: number) => padT + ih - ((v - lo) / (hi - lo)) * ih;
  const every = Math.ceil(data.length / Math.max(1, Math.floor(iw / 44)));
  const paths = series.map((s) => {
    let d = '';
    let pen = false;
    data.forEach((p, i) => {
      const v = p.values[s.key];
      if (typeof v !== 'number') { pen = false; return; }
      d += `${pen ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`;
      pen = true;
    });
    return d;
  });
  const first = series[0];
  const pts = data.map((p, i) => ({ i, v: p.values[first?.key] })).filter((p): p is { i: number; v: number } => typeof p.v === 'number');
  const areaPath = area && pts.length > 1 ? `M${x(pts[0].i)},${padT + ih}` + pts.map((p) => `L${x(p.i)},${y(p.v)}`).join('') + `L${x(pts[pts.length - 1].i)},${padT + ih}Z` : '';
  const onMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const i = Math.round(((px - padL) / iw) * (data.length - 1));
    setHover(Math.max(0, Math.min(data.length - 1, i)));
  };
  return (
    <div className="chart" ref={ref}>
      <svg height={height} onPointerMove={onMove} onPointerDown={onMove} onPointerLeave={() => setHover(null)} role="img" aria-label={`Line chart of ${series.map((s) => s.label).join(', ')}`}>
        <g className="grid">
          {[0, 0.5, 1].map((f) => {
            const v = lo + (hi - lo) * f;
            return <g key={f}><line x1={padL} x2={W - padR} y1={y(v)} y2={y(v)} /><text x={padL - 6} y={y(v) + 4} textAnchor="end">{compact(v)}</text></g>;
          })}
        </g>
        {areaPath && <path d={areaPath} fill={first.color} opacity={0.12} />}
        {paths.map((d, i) => <path key={series[i].key} d={d} fill="none" stroke={series[i].color} strokeWidth={2.25} strokeLinejoin="round" strokeLinecap="round" />)}
        {data.map((p, i) => (i % every === 0 ? <text key={p.key} x={x(i)} y={height - 6} textAnchor="middle">{p.label}</text> : null))}
        {hover !== null && (
          <g>
            <line x1={x(hover)} x2={x(hover)} y1={padT} y2={padT + ih} stroke="var(--line-strong)" />
            {series.map((s) => {
              const v = data[hover].values[s.key];
              return typeof v === 'number' ? <circle key={s.key} cx={x(hover)} cy={y(v)} r={4} fill={s.color} stroke="var(--card)" strokeWidth={2} /> : null;
            })}
          </g>
        )}
        {!hasData && <text x={padL + iw / 2} y={padT + ih / 2} textAnchor="middle" style={{ fontSize: 13 }}>No data recorded for this period</text>}
      </svg>
      {hover !== null && data[hover] && hasData && (
        <div className="tip" style={{ left: Math.min(W - 60, Math.max(60, x(hover))), top: padT + 6 }}>
          <b>{data[hover].label}</b>
          {series.map((s) => <div key={s.key}>{s.label}: {typeof data[hover].values[s.key] === 'number' ? format(data[hover].values[s.key]!) : '–'}</div>)}
        </div>
      )}
      {legend && <div className="legend">{series.map((s) => <span key={s.key}><i className="dot" style={{ background: s.color }} />{s.label}</span>)}</div>}
    </div>
  );
}

export function Donut({ parts, size = 120, stroke = 16, children }: { parts: { label: string; value: number; color: string }[]; size?: number; stroke?: number; children?: ReactNode }) {
  const total = parts.reduce((a, p) => a + p.value, 0);
  const r = (size - stroke) / 2, c = 2 * Math.PI * r;
  let acc = 0;
  return (
    <div style={{ position: 'relative', width: size, height: size, flexShrink: 0 }} role="img" aria-label={parts.map((p) => `${p.label} ${total ? Math.round((p.value / total) * 100) : 0}%`).join(', ')}>
      <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} className="ring-track" />
        {total > 0 && parts.map((p) => {
          const len = (p.value / total) * c;
          const el = <circle key={p.label} cx={size / 2} cy={size / 2} r={r} fill="none" stroke={p.color} strokeWidth={stroke} strokeDasharray={`${Math.max(0, len - 2)} ${c}`} strokeDashoffset={-acc} className="ring-arc" />;
          acc += len;
          return el;
        })}
      </svg>
      {children && <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', textAlign: 'center' }}>{children}</div>}
    </div>
  );
}

function compact(v: number): string {
  const a = Math.abs(v);
  if (a >= 10000) return `${Math.round(v / 1000)}k`;
  if (a >= 1000) return `${(v / 1000).toFixed(1).replace(/\.0$/, '')}k`;
  if (a < 10 && a > 0) return v.toFixed(1).replace(/\.0$/, '');
  return String(Math.round(v));
}
