import { useRef, useState } from 'react';
import { Download, Upload, Trash2, Sparkles, Copy, Pencil } from 'lucide-react';
import type { Food } from '../types';
import { useStore } from '../store/useStore';
import { useDay } from '../store/selectors';
import { todayKey } from '../lib/dates';
import { isMinor, ACTIVITY_FACTORS } from '../lib/energy';
import { isStoragePersistent } from '../store/storage';
import { BackBar, Confirm, NumberField, Segmented, Sheet, TextField, Toggle, Empty } from '../components/ui';
import { HeightField, WeightField } from './profile/HeightWeight';
import { ACTIVITY, DIETS, GOALS, SEXES, SPORTS } from './profile/options';
import { FoodRow } from './food/FoodRow';
import { CustomFoodSheet } from './food/CustomFoodSheet';
import { downloadFile } from '../lib/download';
import { APP_VERSION } from '../version';

export function PersonalScreen() {
  const { profile, updateProfile } = useStore();
  return (
    <div className="screen">
      <BackBar title="Personal details" />
      <div className="stack" style={{ gap: 16 }}>
        <TextField label="Name" value={profile.name} onChange={(name) => updateProfile({ name })} optional />
        <div className="grid2">
          <NumberField label="Age" unit="years" value={profile.age} onChange={(age) => updateProfile({ age })} min={10} max={100} optional />
          <label className="field"><span>Sex <span className="faint">· for energy estimate</span></span>
            <select className="input" value={profile.sex} onChange={(e) => updateProfile({ sex: e.target.value as typeof profile.sex })}>
              {SEXES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
            </select></label>
        </div>
        <HeightField cm={profile.heightCm} units={profile.units} onChange={(heightCm) => updateProfile({ heightCm })} />
        <WeightField kg={profile.weightKg} units={profile.units} onChange={(weightKg) => updateProfile({ weightKg })} />
        <AvatarField />
        <div className="hint">Your details stay on this device and are used only for the energy estimates. Sport, goal and diet preferences are in Sport & training.</div>
      </div>
    </div>
  );
}

export function SportScreen() {
  const { profile, updateProfile } = useStore();
  const minor = isMinor(profile);
  return (
    <div className="screen">
      <BackBar title="Sport & training" />
      <div className="stack" style={{ gap: 16 }}>
        <label className="field"><span>Primary sport</span>
          <select className="input" value={profile.sport} onChange={(e) => updateProfile({ sport: e.target.value as typeof profile.sport })}>
            {SPORTS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
          </select></label>
        <label className="field"><span>Activity level outside training</span>
          <select className="input" value={profile.activityLevel} onChange={(e) => updateProfile({ activityLevel: e.target.value as typeof profile.activityLevel })}>
            {ACTIVITY.map((s) => <option key={s.value} value={s.value}>{s.label} · {s.desc}</option>)}
          </select></label>
        <NumberField label="Training days per week" value={profile.trainingDaysPerWeek} onChange={(v) => v !== undefined && updateProfile({ trainingDaysPerWeek: v })} min={0} max={7} />
        <div className="card row between">
          <div><div style={{ fontWeight: 600 }}>Athlete performance mode</div><div className="faint" style={{ fontSize: 13 }}>Training, rest and competition-day targets, pre/post-workout meals, competition planning</div></div>
          <Toggle checked={profile.athleteMode} onChange={(v) => updateProfile({ athleteMode: v })} label="Athlete performance mode" />
        </div>
        <div className="field"><span>Goal</span>
          <div className="stack" style={{ gap: 8 }}>
            {GOALS.filter((g) => !(g.adultOnly && minor)).map((g) => (
              <button key={g.value} className="opt" role="radio" aria-checked={profile.goal === g.value} onClick={() => updateProfile({ goal: g.value })}>
                <div><div className="t">{g.label}</div><div className="s">{g.desc}</div></div>
              </button>
            ))}
          </div>
          {minor && <span className="hint">Weight-loss goals are not offered for athletes under 18.</span>}
        </div>
        <div className="field"><span>Nutrition preferences</span>
          <div className="row wrap" style={{ gap: 8 }}>
            {DIETS.map((d) => <button key={d} className="chip" aria-pressed={profile.dietPrefs.includes(d)} onClick={() => updateProfile({ dietPrefs: profile.dietPrefs.includes(d) ? profile.dietPrefs.filter((x) => x !== d) : [...profile.dietPrefs, d] })}>{d}</button>)}
          </div>
        </div>
        <div className="hint">Changes save automatically.</div>
      </div>
    </div>
  );
}

function AvatarField() {
  const { profile, updateProfile, toast } = useStore();
  const ref = useRef<HTMLInputElement>(null);
  const onFile = async (f: File) => {
    if (!/^image\/(png|jpe?g|webp|gif)$/.test(f.type)) return toast('Choose a PNG, JPEG, WebP or GIF image.');
    if (f.size > 15 * 1024 * 1024) return toast('That image is too large (over 15 MB).');
    try { updateProfile({ avatar: await resizeImage(f, 192) }); toast('Profile photo updated'); }
    catch { toast('That image could not be read.'); }
  };
  return (
    <div className="field"><span>Profile photo <span className="faint">· optional, stays on this device</span></span>
      <div className="row">
        <span className="avatar">{profile.avatar ? <img src={profile.avatar} alt="" /> : (profile.name || 'A')[0].toUpperCase()}</span>
        <button type="button" className="btn sm" onClick={() => ref.current?.click()}>{profile.avatar ? 'Change photo' : 'Add photo'}</button>
        {profile.avatar && <button type="button" className="btn sm danger" onClick={() => updateProfile({ avatar: undefined })}>Remove</button>}
        <input ref={ref} type="file" accept="image/png,image/jpeg,image/webp,image/gif" hidden aria-label="Profile photo file" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) onFile(f); }} />
      </div>
    </div>
  );
}

/** Downscale and centre-crop an image to a small square JPEG data URL, so storage stays tiny and no metadata (EXIF, GPS) is kept. */
function resizeImage(file: File, size: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = c.height = size;
      const s = Math.min(img.width, img.height);
      c.getContext('2d')!.drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, size, size);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('bad image')); };
    img.src = url;
  });
}

export function TargetsScreen() {
  const { profile, updateProfile, settings, updateSettings } = useStore();
  const day = useDay(todayKey());
  const t = day.targets;
  const o = profile.targetOverrides;
  const minor = isMinor(profile);
  const setO = (k: keyof typeof o) => (v: number | undefined) => updateProfile({ targetOverrides: { ...o, [k]: v } });
  return (
    <div className="screen">
      <BackBar title="Nutrition & performance" />
      <div className="stack" style={{ gap: 16 }}>
        <div className="card">
          <div className="card-h"><h2>Today’s targets</h2><span className="badge accent">{day.dayType === 'competition' ? 'Competition day' : day.dayType === 'training' ? 'Training day' : 'Rest day'}</span></div>
          <div className="kv"><span>Energy</span><span>{t.kcal.toLocaleString()} kcal</span></div>
          <div className="kv"><span>Protein</span><span>{t.protein} g{profile.weightKg ? ` · ${(t.protein / profile.weightKg).toFixed(1)} g/kg` : ''}</span></div>
          <div className="kv"><span>Carbohydrate</span><span>{t.carbs} g{profile.weightKg ? ` · ${(t.carbs / profile.weightKg).toFixed(1)} g/kg` : ''}</span></div>
          <div className="kv"><span>Fat</span><span>{t.fat} g</span></div>
          <div className="kv"><span>Water</span><span>{(t.waterMl / 1000).toFixed(2)} L</span></div>
          <div className="kv"><span>Steps</span><span>{t.steps.toLocaleString()}</span></div>
          <div className="hint" style={{ marginTop: 8 }}>
            {t.method === 'eer-youth' ? `Estimated need ${t.maintenance.toLocaleString()} kcal from the Institute of Medicine equations for ages 9–18, which include energy for growth.`
              : t.method === 'mifflin' ? `Estimated need ${t.maintenance.toLocaleString()} kcal: resting energy (Mifflin-St Jeor) × activity factor ${ACTIVITY_FACTORS[profile.activityLevel]}.`
              : 'Using default values. Add age, height and weight for personal estimates.'}
            {profile.athleteMode ? (minor ? ' +10% on training and competition days; never below your estimated need.' : ' +10% on training and competition days, −8% on rest days.') : ''}
            {' '}Macros add up to {t.macroKcal.toLocaleString()} kcal (protein and carbohydrate 4 kcal/g, fat 9 kcal/g).
          </div>
          {t.notes.map((n) => <div key={n} className="hint" style={{ marginTop: 6 }}>{n}</div>)}
        </div>
        <div className="eyebrow">Custom targets · leave empty to use the calculated values</div>
        <div className="grid2">
          <NumberField label="Energy" unit="kcal" value={o.kcal} onChange={setO('kcal')} min={isMinor(profile) ? 1500 : 1200} max={8000} optional />
          <NumberField label="Protein" unit="g" value={o.protein} onChange={setO('protein')} min={20} max={500} optional />
          <NumberField label="Carbohydrate" unit="g" value={o.carbs} onChange={setO('carbs')} min={20} max={1500} optional />
          <NumberField label="Fat" unit="g" value={o.fat} onChange={setO('fat')} min={20} max={400} optional />
          <NumberField label="Water" unit="ml" value={o.waterMl} onChange={setO('waterMl')} min={500} max={10000} optional />
          <NumberField label="Steps" value={o.steps} onChange={setO('steps')} min={1000} max={50000} optional />
        </div>
        {isMinor(profile) && <div className="hint">For athletes under 18, custom energy targets start at 1,500 kcal and no deficit is calculated automatically.</div>}
        <div className="card row between">
          <div><div style={{ fontWeight: 600 }}>Hide calories and weight</div><div className="faint" style={{ fontSize: 13 }}>Focus on protein, carbohydrate and fat instead of calorie numbers, energy balance and body weight</div></div>
          <Toggle checked={settings.hideCalories} onChange={(v) => updateSettings({ hideCalories: v })} label="Hide calories and weight" />
        </div>
        <div className="card row between">
          <div><div style={{ fontWeight: 600 }}>Track micronutrients</div><div className="faint" style={{ fontSize: 13 }}>Show fiber, sodium, iron and more when logging</div></div>
          <Toggle checked={profile.trackMicros} onChange={(v) => updateProfile({ trackMicros: v })} label="Track micronutrients" />
        </div>
        <button className="btn block" onClick={() => updateProfile({ targetOverrides: {} })} disabled={!Object.values(o).some(Boolean)}>Reset to calculated targets</button>
      </div>
    </div>
  );
}

export function AppearanceScreen() {
  const { settings, updateSettings, profile, updateProfile } = useStore();
  return (
    <div className="screen">
      <BackBar title="Appearance & units" />
      <div className="stack" style={{ gap: 16 }}>
        <div className="field"><span>Appearance</span>
          <Segmented label="Appearance" value={settings.theme} onChange={(theme) => updateSettings({ theme })} options={[{ value: 'system', label: 'System' }, { value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }]} /></div>
        <div className="field"><span>Measurement units</span>
          <Segmented label="Units" value={profile.units} onChange={(units) => updateProfile({ units })} options={[{ value: 'metric', label: 'Metric (kg, cm, ml)' }, { value: 'imperial', label: 'Imperial (lb, ft, fl oz)' }]} /></div>
        <div className="hint">Data is stored in metric and converted for display, so switching units never changes your records.</div>
      </div>
    </div>
  );
}

export function NotificationsScreen() {
  const { settings, updateSettings } = useStore();
  const [perm, setPerm] = useState(() => (typeof Notification === 'undefined' ? 'unsupported' : Notification.permission));
  const set = async (k: keyof typeof settings.notifications, v: boolean) => {
    if (v && perm === 'default' && typeof Notification !== 'undefined') {
      try { setPerm(await Notification.requestPermission()); } catch { setPerm('unsupported'); }
    }
    updateSettings({ notifications: { ...settings.notifications, [k]: v } });
  };
  const items: [keyof typeof settings.notifications, string, string][] = [
    ['meals', 'Meal reminders', 'If nothing is logged by 9 AM, 1 PM and 7 PM'],
    ['hydration', 'Hydration reminders', 'Every 2 hours while under target'],
    ['sync', 'Sync issues', 'When a connected device stops syncing'],
    ['weekly', 'Weekly summary', 'Monday morning recap'],
  ];
  return (
    <div className="screen">
      <BackBar title="Notifications" />
      <div className="stack">
        <div className="card flush">
          {items.map(([k, l, d]) => (
            <div key={k} className="li"><div className="grow"><div className="t">{l}</div><div className="s">{d}</div></div><Toggle checked={settings.notifications[k]} onChange={(v) => set(k, v)} label={l} /></div>
          ))}
        </div>
        <div className="hint">
          {perm === 'denied' ? 'Notifications are blocked in your browser settings. Preferences are saved for when you allow them. ' : perm === 'unsupported' ? 'This browser can’t show notifications. Preferences are saved for the iOS app. ' : ''}
          Scheduled reminders are delivered by the native app (Expo Notifications). In the web version these preferences are stored only.
        </div>
      </div>
    </div>
  );
}

export function PrivacyScreen() {
  const s = useStore();
  const [confirm, setConfirm] = useState<null | 'delete' | 'demo'>(null);
  const [exported, setExported] = useState<string | null>(null);
  const [importErr, setImportErr] = useState<string | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const counts = `${s.entries.length} food entries, ${s.workouts.length} sessions, ${s.daily.length} daily summaries`;
  const demoCount = s.entries.filter((e) => e.demo).length + s.workouts.filter((w) => w.source === 'demo').length + s.daily.filter((d) => d.source === 'demo').length;

  const doExport = async () => {
    const json = s.exportData();
    const ok = await downloadFile(`kinetic-export-${todayKey()}.json`, json, 'application/json');
    s.updateSettings({ lastExportAt: Date.now() });
    if (!ok) setExported(json);
    else s.toast('Export saved');
  };
  return (
    <div className="screen">
      <BackBar title="Data & privacy" />
      <div className="stack" style={{ gap: 16 }}>
        <div className="card">
          <div className="card-h"><h2>Your data</h2></div>
          <p className="muted" style={{ margin: '0 0 12px', fontSize: 14 }}>Everything is stored in this browser on this device only ({counts}). There is no account and no cloud sync, so nothing is sent to a server. Food searches send only the search text or barcode to Open Food Facts.</p>
          <p className="hint" style={{ margin: '0 0 12px' }}>Browser storage can be cleared by the browser (for example Safari may clear data for sites not added to the Home Screen and unused for weeks). Add Kinetic to your Home Screen and export a backup regularly. {s.settings.lastExportAt ? `Last export: ${new Date(s.settings.lastExportAt).toLocaleDateString()}.` : 'No export yet.'}</p>
          {!isStoragePersistent() && <p className="err" style={{ margin: '0 0 12px' }}>This browser is blocking storage, so data will be lost when the page closes. Export to keep a copy.</p>}
          <div className="grid2">
            <button className="btn" onClick={doExport}><Download size={16} /> Export JSON</button>
            <button className="btn" onClick={() => file.current?.click()}><Upload size={16} /> Import</button>
          </div>
          <input ref={file} type="file" accept="application/json,.json" hidden onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (!f) return;
            try { s.importData(await f.text()); setImportErr(null); s.toast('Data imported'); } catch (err) { setImportErr((err as Error).message); }
          }} />
          {importErr && <div className="err" style={{ marginTop: 8 }}>{importErr}</div>}
        </div>

        <div className="card">
          <div className="card-h"><h2>Privacy controls</h2></div>
          <div className="row between" style={{ padding: '6px 0' }}><div><div>Store heart rate & HRV</div><div className="faint" style={{ fontSize: 13 }}>From connected devices</div></div><Toggle checked={s.settings.privacy.storeHeartRate} onChange={(v) => s.updateSettings({ privacy: { ...s.settings.privacy, storeHeartRate: v } })} label="Store heart rate" /></div>
          <div className="row between" style={{ padding: '6px 0' }}><div><div>Store sleep</div><div className="faint" style={{ fontSize: 13 }}>From connected devices</div></div><Toggle checked={s.settings.privacy.storeSleep} onChange={(v) => s.updateSettings({ privacy: { ...s.settings.privacy, storeSleep: v } })} label="Store sleep" /></div>
        </div>

        <div className="card">
          <div className="card-h"><h2>Demonstration mode</h2>{s.settings.demoMode && <span className="badge demo">On</span>}</div>
          <p className="muted" style={{ margin: '0 0 12px', fontSize: 14 }}>Demo mode fills Kinetic with simulated wearable data and sample meals so you can explore every feature. Simulated records are labeled wherever they appear. {demoCount ? `${demoCount} simulated records stored.` : ''}</p>
          {s.settings.demoMode || demoCount ? (
            <button className="btn block" style={{ color: 'var(--demo)' }} onClick={() => setConfirm('demo')}><Sparkles size={16} /> Turn off and remove demo data</button>
          ) : (
            <button className="btn block" style={{ color: 'var(--demo)' }} onClick={() => s.completeOnboarding({}, true)}><Sparkles size={16} /> Load demo data</button>
          )}
        </div>

        <div className="card">
          <div className="card-h"><h2>Delete everything</h2></div>
          <p className="muted" style={{ margin: '0 0 12px', fontSize: 14 }}>Permanently removes your profile, logs and connections from this device.</p>
          <button className="btn danger block" onClick={() => setConfirm('delete')}><Trash2 size={16} /> Delete all data</button>
        </div>
      </div>
      {confirm === 'delete' && <Confirm title="Delete all data?" body="This cannot be undone. Export first if you want a copy." confirmLabel="Delete all" danger onCancel={() => setConfirm(null)} onConfirm={() => { s.resetAll(); setConfirm(null); }} />}
      {confirm === 'demo' && <Confirm title="Remove demo data?" body="All simulated sessions, daily data and sample meals are deleted. Your own entries are kept." confirmLabel="Remove" onCancel={() => setConfirm(null)} onConfirm={() => { s.clearDemoData(); setConfirm(null); }} />}
      {exported && (
        <Sheet title="Export" onClose={() => setExported(null)}>
          <div className="stack">
            <div className="hint">Downloads aren’t available here. Copy the JSON and save it as a .json file.</div>
            <textarea className="input num" readOnly value={exported} style={{ minHeight: 240, fontSize: 12, fontFamily: 'ui-monospace, monospace' }} aria-label="Exported data" />
            <button className="btn primary block" onClick={async () => { try { await navigator.clipboard.writeText(exported); s.toast('Copied'); } catch { s.toast('Select the text and copy it manually'); } }}><Copy size={16} /> Copy</button>
          </div>
        </Sheet>
      )}
    </div>
  );
}

export function FoodsScreen() {
  const { customFoods, deleteCustomFood } = useStore();
  const [edit, setEdit] = useState<Food | 'new' | null>(null);
  const [del, setDel] = useState<Food | null>(null);
  return (
    <div className="screen">
      <BackBar title="My foods & recipes" right={<button className="btn ghost sm" onClick={() => setEdit('new')}>New</button>} />
      {customFoods.length === 0 ? (
        <Empty icon={<Pencil size={28} />} title="No custom foods yet" body="Create foods from a nutrition label, or build recipes from the Add tab." action={<button className="btn sm" onClick={() => setEdit('new')}>Create food</button>} />
      ) : (
        <div className="card flush">
          {customFoods.map((f) => (
            <div key={f.id} className="row" style={{ gap: 0 }}>
              <div className="grow"><FoodRow food={f} onOpen={() => (f.source === 'recipe' ? null : setEdit(f))} subtitle={f.source === 'recipe' ? 'Recipe · per portion' : undefined} /></div>
              <button className="icon-btn" aria-label={`Delete ${f.name}`} onClick={() => setDel(f)} style={{ marginRight: 6 }}><Trash2 size={17} /></button>
            </div>
          ))}
        </div>
      )}
      <div className="hint" style={{ margin: '12px 4px' }}>Editing a food doesn’t change entries already logged; each log keeps the values it was logged with.</div>
      {edit && <CustomFoodSheet initial={edit === 'new' ? undefined : edit} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); useStore.getState().toast('Food saved'); }} />}
      {del && <Confirm title={`Delete ${del.name}?`} body="Past entries keep their values." confirmLabel="Delete" danger onCancel={() => setDel(null)} onConfirm={() => { deleteCustomFood(del.id); setDel(null); }} />}
    </div>
  );
}

export function AboutScreen() {
  return (
    <div className="screen">
      <BackBar title="About" />
      <div className="card stack" style={{ gap: 10, fontSize: 15 }}>
        <div style={{ font: '700 22px/1.2 var(--font-display)' }}>Kinetic <span className="faint" style={{ fontSize: 14, fontWeight: 500 }}>v{APP_VERSION}</span></div>
        <p className="muted" style={{ margin: 0 }}>Nutrition, training, energy and recovery in one place, built for athletes.</p>
        <div className="kv"><span>Food data</span><span>USDA FoodData Central, Open Food Facts</span></div>
        <div className="kv"><span>Energy needs</span><span>Mifflin-St Jeor (adults), IOM 2005 (under 18)</span></div>
        <div className="kv"><span>Workout energy</span><span>Compendium METs</span></div>
        <div className="kv"><span>Apple Health</span><span>Native iOS build only</span></div>
        <div className="kv"><span>Garmin Connect</span><span>Needs Health API approval</span></div>
        <p className="hint" style={{ margin: 0 }}>Kinetic offers general nutrition information, not medical advice. Athletes with specific needs should work with a registered sports dietitian.</p>
      </div>
    </div>
  );
}
