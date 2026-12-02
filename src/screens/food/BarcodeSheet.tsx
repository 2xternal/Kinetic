import { useEffect, useRef, useState } from 'react';
import { ScanLine, Loader2 } from 'lucide-react';
import type { Food } from '../../types';
import { isValidBarcode, lookupBarcode } from '../../services/openFoodFacts';
import { useStore } from '../../store/useStore';
import { Sheet } from '../../components/ui';

interface Detector { detect(src: CanvasImageSource): Promise<{ rawValue: string }[]> }
declare global { interface Window { BarcodeDetector?: new (o: { formats: string[] }) => Detector } }

/**
 * Barcode lookup. Uses the camera + BarcodeDetector API where the browser supports it
 * (Chrome on Android, some desktop browsers); otherwise the code can be typed in.
 * Lookups go to Open Food Facts; local custom foods with a matching barcode are found first.
 */
export function BarcodeSheet({ onClose, onFound, onCreate }: { onClose(): void; onFound(f: Food): void; onCreate(code: string): void }) {
  const customFoods = useStore((s) => s.customFoods);
  const [code, setCode] = useState('');
  const [state, setState] = useState<'idle' | 'loading' | 'notfound' | 'error'>('idle');
  const [msg, setMsg] = useState('');
  const [camera, setCamera] = useState<'off' | 'on' | 'unsupported' | 'denied'>(() => (window.BarcodeDetector && navigator.mediaDevices ? 'off' : 'unsupported'));
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);

  const lookup = async (c: string) => {
    const clean = c.replace(/\D/g, '');
    if (!isValidBarcode(clean)) { setState('error'); setMsg('Barcodes are 8, 12, 13 or 14 digits.'); return; }
    const local = customFoods.find((f) => f.barcode === clean);
    if (local) return onFound(local);
    setState('loading');
    const res = await lookupBarcode(clean);
    if (!res.ok) { setState('error'); setMsg(`${res.error} You can create the food manually instead.`); return; }
    if (!res.data) { setState('notfound'); setCode(clean); return; }
    onFound(res.data);
  };

  const startCamera = async () => {
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      stream.current = s;
      setCamera('on');
      requestAnimationFrame(() => { if (video.current) { video.current.srcObject = s; video.current.play().catch(() => {}); } });
    } catch {
      setCamera('denied');
    }
  };

  useEffect(() => {
    if (camera !== 'on' || !window.BarcodeDetector) return;
    const det = new window.BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e'] });
    let alive = true;
    const tick = async () => {
      if (!alive || !video.current) return;
      try {
        const r = await det.detect(video.current);
        if (r[0]?.rawValue) { alive = false; stop(); setCode(r[0].rawValue); lookup(r[0].rawValue); return; }
      } catch { /* frame not ready */ }
      setTimeout(tick, 250);
    };
    tick();
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [camera]);

  const stop = () => { stream.current?.getTracks().forEach((t) => t.stop()); stream.current = null; setCamera((c) => (c === 'on' ? 'off' : c)); };
  useEffect(() => () => stream.current?.getTracks().forEach((t) => t.stop()), []);

  return (
    <Sheet title="Scan barcode" onClose={() => { stop(); onClose(); }}>
      <div className="stack" style={{ gap: 14 }}>
        {camera === 'on' ? (
          <div style={{ position: 'relative', borderRadius: 16, overflow: 'hidden', background: '#000', aspectRatio: '4/3' }}>
            <video ref={video} playsInline muted style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            <div style={{ position: 'absolute', inset: '30% 12%', border: '2px solid rgba(255,255,255,.85)', borderRadius: 12 }} />
          </div>
        ) : camera === 'off' ? (
          <button className="btn block" onClick={startCamera}><ScanLine size={18} /> Use camera</button>
        ) : (
          <div className="hint">{camera === 'denied' ? 'Camera access was not granted. ' : 'Camera scanning is not supported in this browser. '}Type the number printed under the barcode.</div>
        )}
        <form className="row" onSubmit={(e) => { e.preventDefault(); lookup(code); }}>
          <input className="input num" inputMode="numeric" placeholder="e.g. 3017620422003" value={code} aria-label="Barcode number"
            onChange={(e) => { setCode(e.target.value); setState('idle'); }} />
          <button className="btn primary" type="submit" disabled={state === 'loading' || !code}>
            {state === 'loading' ? <Loader2 size={18} className="spin" /> : 'Look up'}
          </button>
        </form>
        {state === 'error' && <div className="err" role="alert">{msg}</div>}
        {state === 'notfound' && (
          <div className="card" style={{ background: 'var(--card-2)', border: 0 }}>
            <b>Product not found</b>
            <p className="muted" style={{ margin: '4px 0 12px', fontSize: 14 }}>Open Food Facts has no entry for {code}. Add it from the label and Kinetic will remember the barcode.</p>
            <button className="btn primary block" onClick={() => onCreate(code)}>Create food</button>
          </div>
        )}
        {(state === 'error') && <button className="btn block" onClick={() => onCreate(code.replace(/\D/g, ''))}>Create food manually</button>}
        <div className="hint">Product data from Open Food Facts (ODbL). Check values against the package label.</div>
      </div>
    </Sheet>
  );
}
