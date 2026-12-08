import { ChevronUp, ChevronDown, ShieldCheck, Mail } from 'lucide-react';
import { useStore, defaultDashboard } from '../store/useStore';
import { useNav } from '../router';
import { BackBar, Toggle } from '../components/ui';
import { DASHBOARD_LABELS } from './Home';
import { APP_VERSION } from '../version';
import { CHANGELOG } from '../changelog';

export function DashboardScreen() {
  const { settings, updateSettings } = useStore();
  const list = settings.dashboard;
  const move = (i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= list.length) return;
    const next = [...list];
    [next[i], next[j]] = [next[j], next[i]];
    updateSettings({ dashboard: next });
  };
  return (
    <div className="screen">
      <BackBar title="Dashboard cards" right={<button className="btn ghost sm" onClick={() => updateSettings({ dashboard: defaultDashboard() })}>Reset</button>} />
      <div className="stack">
        <div className="hint" style={{ padding: '0 4px' }}>Choose which cards appear on Home and in what order. Recovery appears only on days with recovery or sleep data.</div>
        <div className="card flush">
          {list.map((c, i) => (
            <div key={c.id} className="li" style={{ gap: 4, paddingRight: 8 }}>
              <span className="t grow">{DASHBOARD_LABELS[c.id]}</span>
              <button className="icon-btn" style={{ width: 36, height: 36 }} aria-label={`Move ${DASHBOARD_LABELS[c.id]} up`} disabled={i === 0} onClick={() => move(i, -1)}><ChevronUp size={18} /></button>
              <button className="icon-btn" style={{ width: 36, height: 36 }} aria-label={`Move ${DASHBOARD_LABELS[c.id]} down`} disabled={i === list.length - 1} onClick={() => move(i, 1)}><ChevronDown size={18} /></button>
              <Toggle checked={c.visible} label={`Show ${DASHBOARD_LABELS[c.id]}`} onChange={(v) => updateSettings({ dashboard: list.map((x) => (x.id === c.id ? { ...x, visible: v } : x)) })} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function PolicyScreen() {
  return (
    <div className="screen">
      <BackBar title="Privacy policy" />
      <div className="card prose">
        <p><b>Summary:</b> Kinetic keeps your information on your device. There is no account, no advertising, no analytics and no tracking.</p>
        <h3>What Kinetic stores</h3>
        <p>Your profile (name, age, sex, height, weight, sport, optional photo), food logs, water, training sessions and plans, competitions, daily health data you enter or import, and your settings.</p>
        <h3>Where it is stored</h3>
        <p>Only in this browser’s local storage on this device. It is not uploaded to Kinetic or any server, and it is not synced between devices. Clearing your browser data, or the browser removing data from unused sites, deletes it, so export a backup if you want to keep it.</p>
        <h3>What leaves your device</h3>
        <ul>
          <li>Food searches and barcode lookups send only the search text or barcode to Open Food Facts (openfoodfacts.org), which has its own privacy policy.</li>
          <li>Nothing else. Kinetic loads no third-party scripts, fonts or trackers.</li>
        </ul>
        <h3>Health integrations</h3>
        <p>Apple Health and Garmin Connect cannot be reached from a website. The web version therefore never receives data from them. Demo mode creates simulated data on your device and labels it “Simulated”.</p>
        <h3>Permissions</h3>
        <p>Kinetic asks for the camera only when you scan a barcode, and for notifications only if you turn on a reminder. The images stay on your device.</p>
        <h3>Your control</h3>
        <ul>
          <li>Export everything as a JSON file in Data & privacy.</li>
          <li>Delete everything permanently in Data & privacy.</li>
          <li>Choose not to store heart-rate and sleep data from devices.</li>
        </ul>
        <h3>Young athletes</h3>
        <p>Kinetic is designed to be suitable for athletes under 18: no weight-loss targets, an option to hide calories and weight, and no data collection. Parents or guardians can review and delete the data on the device at any time.</p>
        <h3>Not medical advice</h3>
        <p>Estimates and guidance in Kinetic are general and educational. Speak to a doctor or registered sports dietitian about your individual needs.</p>
        <p className="hint">Version {APP_VERSION}. Last updated 8 December 2026.</p>
      </div>
    </div>
  );
}

export function HelpScreen() {
  const items: [string, string][] = [
    ['Why is my resting energy lower in the morning?', 'For today, Kinetic shows energy burned so far. Resting energy accumulates through the day. The full-day estimate is shown underneath.'],
    ['Why does activity say “Not recorded”?', 'No session, device data or manual entry exists for that day. Kinetic shows missing data as unavailable rather than zero, so totals are never understated without telling you.'],
    ['How are my targets calculated?', 'Adults: Mifflin-St Jeor resting energy times an activity factor. Under 18: Institute of Medicine equations for young people, which include growth. Athlete mode adds 10% on training and competition days. Details are in Nutrition & performance.'],
    ['Can Kinetic read Apple Health or my Garmin?', 'Not in the web version. Apple Health is only available to native iPhone apps, and Garmin requires an approved partner server. Demo mode lets you explore those features with clearly labelled simulated data.'],
    ['How do I install Kinetic on my iPhone?', 'Open the site in Safari, tap Share, then Add to Home Screen. It then opens full screen and works offline.'],
    ['How do I keep my data safe?', 'Data stays on this device. Use Export in Data & privacy to keep a backup, and Import to restore it on another device.'],
    ['I logged something twice', 'Kinetic ignores an identical item added within a couple of seconds and offers Undo if you add it again shortly after. Tap an entry to edit, move, duplicate or delete it.'],
  ];
  return (
    <div className="screen">
      <BackBar title="Help & support" />
      <div className="stack">
        {items.map(([q, a]) => (
          <details key={q} className="card"><summary style={{ fontWeight: 600, cursor: 'pointer' }}>{q}</summary><p className="muted" style={{ margin: '8px 0 0', fontSize: 14 }}>{a}</p></details>
        ))}
        <div className="callout"><Mail size={15} /><span>Found a problem? Report it on the project’s GitHub page (Issues). Please don’t include personal health details.</span></div>
      </div>
    </div>
  );
}

export function ChangelogScreen() {
  return (
    <div className="screen">
      <BackBar title="What’s new" />
      <div className="stack">
        {CHANGELOG.map((v) => (
          <div key={v.version} className="card">
            <div className="card-h"><h2>Version {v.version}</h2><span className="faint" style={{ fontSize: 13 }}>{v.date}</span></div>
            <ul className="muted" style={{ margin: 0, paddingLeft: 18, fontSize: 14, display: 'grid', gap: 4 }}>{v.items.map((i) => <li key={i}>{i}</li>)}</ul>
          </div>
        ))}
      </div>
    </div>
  );
}

export function AccountScreen() {
  const push = useNav((s) => s.push);
  return (
    <div className="screen">
      <BackBar title="Account" />
      <div className="stack">
        <div className="card">
          <div className="row" style={{ gap: 10, marginBottom: 8 }}><ShieldCheck size={20} color="var(--good)" /><b>Local profile</b></div>
          <p className="muted" style={{ margin: 0, fontSize: 14 }}>Kinetic doesn’t use accounts or cloud sync. Your profile lives only in this browser, so nobody else can access it from another device. To move to a new device, export your data here and import it there.</p>
        </div>
        <button className="btn block" onClick={() => push({ name: 'privacy' })}>Export, import or delete data</button>
      </div>
    </div>
  );
}
