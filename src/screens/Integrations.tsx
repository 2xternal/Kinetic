import { useState } from 'react';
import { RefreshCw, Link2, Unlink, Sparkles, ChevronUp, ChevronDown, ShieldCheck, AlertCircle, Watch, Heart } from 'lucide-react';
import type { DataSource, WearableId } from '../types';
import { useStore, providers } from '../store/useStore';
import { HEALTH_PERMISSIONS, type PermissionKey } from '../services/integrations/types';
import { relativeTime } from '../lib/dates';
import { BackBar, Confirm, Sheet, Toggle } from '../components/ui';

const NAMES: Record<WearableId, string> = { apple_health: 'Apple Health', garmin: 'Garmin Connect' };
const SRC: Record<DataSource, string> = { manual: 'Manual entries', garmin: 'Garmin Connect', apple_health: 'Apple Health', demo: 'Demo (simulated)' };

export function Integrations() {
  const { connections, settings, updateSettings, syncing, sync, disconnect, connect, connectDemo, workouts, daily } = useStore();
  const [setup, setSetup] = useState<WearableId | null>(null);
  const [disc, setDisc] = useState<WearableId | null>(null);
  const [removeData, setRemoveData] = useState(false);

  const move = (i: number, d: -1 | 1) => {
    const p = [...settings.sourcePriority];
    const j = i + d;
    if (j < 0 || j >= p.length) return;
    [p[i], p[j]] = [p[j], p[i]];
    updateSettings({ sourcePriority: p });
  };

  return (
    <div className="screen">
      <BackBar title="Health integrations" />
      <div className="stack">
        {(['apple_health', 'garmin'] as WearableId[]).map((id) => {
          const c = connections[id];
          const count = workouts.filter((w) => (c.status === 'demo' ? w.source === 'demo' && w.simulates === id : w.source === id)).length;
          const days = daily.filter((d) => (c.status === 'demo' ? d.source === 'demo' && d.simulates === id : d.source === id)).length;
          return (
            <section key={id} className="card" aria-label={NAMES[id]}>
              <div className="row" style={{ marginBottom: 12 }}>
                <span className="ico" style={{ width: 42, height: 42, borderRadius: 12, display: 'grid', placeItems: 'center', background: id === 'apple_health' ? 'color-mix(in srgb, #ff2d55 14%, transparent)' : 'var(--accent-soft)', color: id === 'apple_health' ? '#ff2d55' : 'var(--accent)' }}>
                  {id === 'apple_health' ? <Heart size={22} /> : <Watch size={22} />}
                </span>
                <div className="grow">
                  <div style={{ fontWeight: 600 }}>{NAMES[id]}</div>
                  <div className="faint" style={{ fontSize: 13 }}>
                    {c.status === 'connected' && <>Connected · {c.lastSync ? `synced ${relativeTime(c.lastSync)}` : 'not synced yet'}</>}
                    {c.status === 'demo' && <>Demo mode · {c.lastSync ? `simulated sync ${relativeTime(c.lastSync)}` : 'not synced'}</>}
                    {c.status === 'disconnected' && 'Not connected'}
                    {c.status === 'error' && 'Unavailable'}
                  </div>
                </div>
                {c.status === 'demo' ? <span className="badge demo">Simulated</span> : c.status === 'connected' ? <span className="badge good">Live</span> : null}
              </div>
              {c.status === 'error' && c.error && <div className="row" style={{ gap: 8, fontSize: 13, color: 'var(--warn)', marginBottom: 10, alignItems: 'flex-start' }}><AlertCircle size={16} style={{ flexShrink: 0, marginTop: 2 }} />{c.error}</div>}
              {(c.status === 'connected' || c.status === 'demo') && (
                <div className="faint" style={{ fontSize: 13, marginBottom: 12 }}>{count} sessions and {days} daily summaries stored · reads {c.permissions.length} of {HEALTH_PERMISSIONS.length} data types</div>
              )}
              <div className="row wrap" style={{ gap: 8 }}>
                {c.status === 'connected' || c.status === 'demo' ? (
                  <>
                    <button className="btn sm" onClick={() => sync(id)} disabled={!!syncing[id]}><RefreshCw size={15} className={syncing[id] ? 'spin' : undefined} /> {syncing[id] ? 'Syncing…' : 'Sync now'}</button>
                    <button className="btn sm" onClick={() => setSetup(id)}><ShieldCheck size={15} /> Permissions</button>
                    <button className="btn sm danger" onClick={() => { setRemoveData(false); setDisc(id); }}><Unlink size={15} /> Disconnect</button>
                  </>
                ) : (
                  <button className="btn sm primary" onClick={() => setSetup(id)}><Link2 size={15} /> Connect</button>
                )}
              </div>
            </section>
          );
        })}

        <div className="card">
          <div className="card-h"><h2>Data source priority</h2></div>
          <p className="hint" style={{ marginTop: -4 }}>When more than one source reports the same day, Kinetic uses the highest one for each metric instead of adding them together.</p>
          <div className="list">
            {settings.sourcePriority.map((s, i) => (
              <div key={s} className="row" style={{ padding: '6px 0', borderTop: i ? '1px solid var(--line)' : undefined }}>
                <span className="faint num" style={{ width: 18 }}>{i + 1}</span><span className="grow">{SRC[s]}</span>
                <button className="icon-btn" aria-label={`Move ${SRC[s]} up`} disabled={i === 0} onClick={() => move(i, -1)}><ChevronUp size={18} /></button>
                <button className="icon-btn" aria-label={`Move ${SRC[s]} down`} disabled={i === settings.sourcePriority.length - 1} onClick={() => move(i, 1)}><ChevronDown size={18} /></button>
              </div>
            ))}
          </div>
        </div>

        <div className="card">
          <div className="card-h"><h2>How duplicates are prevented</h2></div>
          <ul className="muted" style={{ margin: 0, paddingLeft: 18, fontSize: 14, display: 'grid', gap: 6 }}>
            <li>Every imported record keeps its device ID, so a re-sync updates it instead of adding a copy.</li>
            <li>Sessions of the same sport that overlap by 60% or more are treated as one, keeping the higher-priority source.</li>
            <li>Daily totals (resting and active energy, steps) are stored per source and never summed across sources.</li>
            <li>A device’s active energy already includes its own workouts, so they are not counted twice.</li>
          </ul>
        </div>
      </div>

      {setup && <ConnectSheet id={setup} onClose={() => setSetup(null)} onDemo={(p) => { connectDemo(setup, p); setSetup(null); }}
        onConnect={async (p) => { try { await connect(setup, p); setSetup(null); } catch { /* status shows reason */ } }} />}
      {disc && (
        <Confirm title={`Disconnect ${NAMES[disc]}?`} body={removeData ? 'Imported sessions and daily data from this source will be deleted.' : 'Imported data stays in Kinetic unless you choose to delete it.'}
          confirmLabel="Disconnect" danger onCancel={() => setDisc(null)} onConfirm={() => { disconnect(disc, removeData); setDisc(null); }}>
          <div className="row between" style={{ marginBottom: 18 }}><span style={{ fontSize: 15 }}>Delete imported data</span><Toggle checked={removeData} onChange={setRemoveData} label="Delete imported data" /></div>
        </Confirm>
      )}
      <span className="sr-only" aria-live="polite">{Object.values(syncing).some(Boolean) ? 'Syncing' : ''}</span>
    </div>
  );
}

function ConnectSheet({ id, onClose, onConnect, onDemo }: { id: WearableId; onClose(): void; onConnect(p: PermissionKey[]): void; onDemo(p: PermissionKey[]): void }) {
  const conn = useStore((s) => s.connections[id]);
  const [perms, setPerms] = useState<PermissionKey[]>(conn.permissions.length ? (conn.permissions as PermissionKey[]) : ['energy', 'steps', 'workouts']);
  const p = providers[id];
  const available = p.isAvailable();
  const isDemo = conn.status === 'demo';
  return (
    <Sheet title={NAMES[id]} onClose={onClose}>
      <div className="stack" style={{ gap: 14 }}>
        <div className="eyebrow">Choose what Kinetic can read. Only these data types are requested.</div>
        <div className="card flush">
          {HEALTH_PERMISSIONS.map((h) => (
            <div key={h.key} className="li">
              <span className="grow t" style={{ whiteSpace: 'normal' }}>{h.label}</span>
              <Toggle checked={perms.includes(h.key)} label={h.label} onChange={(v) => setPerms(v ? [...perms, h.key] : perms.filter((x) => x !== h.key))} />
            </div>
          ))}
        </div>
        <div className="hint">Kinetic never writes to {NAMES[id]} and never shares health data.</div>
        {!available && (
          <div className="card" style={{ background: 'var(--card-2)', border: 0 }}>
            <div className="row" style={{ gap: 8, fontWeight: 600, marginBottom: 6 }}><AlertCircle size={16} color="var(--warn)" /> Live connection unavailable</div>
            <p className="muted" style={{ margin: '0 0 8px', fontSize: 14 }}>{p.unavailableReason}</p>
            <div className="faint" style={{ fontSize: 13 }}>Requires:</div>
            <ul className="faint" style={{ margin: '4px 0 0', paddingLeft: 18, fontSize: 13 }}>{p.requirements.map((r) => <li key={r}>{r}</li>)}</ul>
          </div>
        )}
        {available && <button className="btn primary block" disabled={!perms.length} onClick={() => onConnect(perms)}><Link2 size={16} /> Connect {NAMES[id]}</button>}
        <button className="btn block" disabled={!perms.length} onClick={() => onDemo(perms)} style={{ color: 'var(--demo)' }}>
          <Sparkles size={16} /> {isDemo ? 'Update demo permissions' : 'Use demo mode instead'}
        </button>
        <div className="hint">Demo mode creates simulated data labeled “Simulated” everywhere it appears. It is never shown as real {NAMES[id]} data and can be removed in Data & privacy.</div>
      </div>
    </Sheet>
  );
}
