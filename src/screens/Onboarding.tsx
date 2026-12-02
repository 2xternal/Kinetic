import { useState } from 'react';
import { ChevronLeft, Heart, Watch, Sparkles, Zap } from 'lucide-react';
import type { Profile, WearableId } from '../types';
import { useStore, defaultProfile } from '../store/useStore';
import { NumberField, Segmented, TextField } from '../components/ui';
import { HeightField, WeightField } from './profile/HeightWeight';
import { ACTIVITY, DIETS, GOALS, SEXES, SPORTS } from './profile/options';
import { isMinor } from '../lib/energy';

const STEPS = ['welcome', 'units', 'about', 'body', 'sport', 'goal', 'diet', 'wearables', 'ready'] as const;
type Step = (typeof STEPS)[number];
const OPTIONAL: Step[] = ['about', 'body', 'diet', 'wearables'];

export function Onboarding() {
  const complete = useStore((s) => s.completeOnboarding);
  const [i, setI] = useState(0);
  const [p, setP] = useState<Profile>(defaultProfile());
  const step = STEPS[i];
  const up = (patch: Partial<Profile>) => setP((x) => ({ ...x, ...patch }));
  const next = () => setI((n) => Math.min(STEPS.length - 1, n + 1));
  const back = () => setI((n) => Math.max(0, n - 1));
  const minor = isMinor(p);
  const [invalid, setInvalid] = useState<Record<string, boolean>>({});
  const valid = (k: string) => (ok: boolean) => setInvalid((x) => ({ ...x, [k]: !ok }));
  const ageInvalid = Object.values(invalid).some(Boolean);

  return (
    <div className="onb">
      <div>
        {i > 0 && (
          <div className="row" style={{ gap: 8 }}>
            <button className="icon-btn" onClick={back} aria-label="Back" style={{ marginLeft: -10 }}><ChevronLeft size={24} /></button>
            <div className="progress-dots grow" aria-label={`Step ${i} of ${STEPS.length - 1}`}>{STEPS.slice(1).map((s, j) => <i key={s} className={j < i ? 'on' : ''} />)}</div>
            {OPTIONAL.includes(step) ? <button className="btn ghost sm" onClick={next}>Skip</button> : <span style={{ width: 52 }} />}
          </div>
        )}
      </div>

      <div key={step} style={{ animation: 'enter .3s var(--ease)', paddingTop: 8 }}>
        {step === 'welcome' && (
          <div style={{ paddingTop: '12vh' }}>
            <div style={{ width: 64, height: 64, borderRadius: 18, background: 'var(--accent-bg)', display: 'grid', placeItems: 'center', color: '#fff' }}><Zap size={32} fill="#fff" /></div>
            <h1 style={{ fontSize: 34 }}>Kinetic</h1>
            <p className="lead">Fuel, training and recovery in one place. Built for athletes who want to understand how what they eat drives how they perform.</p>
            <ul className="muted" style={{ paddingLeft: 18, lineHeight: 1.8, fontSize: 15 }}>
              <li>Log a meal in seconds from a USDA-based food database</li>
              <li>See energy in vs. energy out with clear data sources</li>
              <li>Training and rest day fueling, recovery and trends</li>
            </ul>
          </div>
        )}
        {step === 'units' && (
          <>
            <h1>Measurement units</h1>
            <p className="lead">You can change this any time.</p>
            <Segmented label="Units" value={p.units} onChange={(units) => up({ units })} options={[{ value: 'metric', label: 'Metric' }, { value: 'imperial', label: 'Imperial' }]} />
            <p className="hint" style={{ marginTop: 10 }}>{p.units === 'metric' ? 'Kilograms, centimetres, millilitres, kilometres' : 'Pounds, feet and inches, fluid ounces, miles'}</p>
          </>
        )}
        {step === 'about' && (
          <>
            <h1>About you</h1>
            <p className="lead">Age and sex refine your resting energy estimate.</p>
            <div className="stack" style={{ gap: 16 }}>
              <TextField label="First name" value={p.name} onChange={(name) => up({ name })} optional />
              <NumberField label="Age" unit="years" value={p.age} onChange={(age) => up({ age })} min={10} max={100} optional onValidityChange={valid('age')} />
              <div className="field"><span>Sex</span>
                <Segmented label="Sex" value={p.sex} onChange={(sex) => up({ sex })} options={SEXES.map((s) => ({ value: s.value, label: s.value === 'unspecified' ? 'Not say' : s.label }))} /></div>
              {minor && <div className="card" style={{ background: 'var(--accent-soft)', border: 0, fontSize: 14 }}>For athletes under 18, Kinetic focuses on fueling for growth and performance. Calorie-deficit targets and weight-loss goals are turned off.</div>}
            </div>
          </>
        )}
        {step === 'body' && (
          <>
            <h1>Height and weight</h1>
            <p className="lead">Used for energy, protein and hydration targets. Weight is optional.</p>
            <div className="stack" style={{ gap: 16 }}>
              <HeightField cm={p.heightCm} units={p.units} onChange={(heightCm) => up({ heightCm })} onValidityChange={valid('height')} />
              <WeightField kg={p.weightKg} units={p.units} onChange={(weightKg) => up({ weightKg })} onValidityChange={valid('weight')} />
            </div>
          </>
        )}
        {step === 'sport' && (
          <>
            <h1>Your training</h1>
            <div className="stack" style={{ gap: 16, marginTop: 16 }}>
              <div className="field"><span>Primary sport</span>
                <div className="row wrap" style={{ gap: 8 }}>{SPORTS.map((s) => <button key={s.value} className="chip" aria-pressed={p.sport === s.value} onClick={() => up({ sport: s.value })}>{s.label}</button>)}</div></div>
              <div className="field"><span>Activity level</span>
                <div className="stack" style={{ gap: 8 }}>{ACTIVITY.map((a) => (
                  <button key={a.value} className="opt" role="radio" aria-checked={p.activityLevel === a.value} onClick={() => up({ activityLevel: a.value })}>
                    <div><div className="t">{a.label}</div><div className="s">{a.desc}</div></div></button>
                ))}</div></div>
              <NumberField label="Training days per week" value={p.trainingDaysPerWeek} onChange={(v) => v !== undefined && up({ trainingDaysPerWeek: v })} min={0} max={7} onValidityChange={valid('days')} />
            </div>
          </>
        )}
        {step === 'goal' && (
          <>
            <h1>Performance goal</h1>
            <p className="lead">Sets how your daily energy and macro targets are calculated.</p>
            <div className="stack" style={{ gap: 8 }}>
              {GOALS.filter((g) => !(g.adultOnly && minor)).map((g) => (
                <button key={g.value} className="opt" role="radio" aria-checked={p.goal === g.value} onClick={() => up({ goal: g.value })}>
                  <div><div className="t">{g.label}</div><div className="s">{g.desc}</div></div></button>
              ))}
            </div>
          </>
        )}
        {step === 'diet' && (
          <>
            <h1>Nutrition preferences</h1>
            <p className="lead">Select any that apply.</p>
            <div className="row wrap" style={{ gap: 8 }}>
              {DIETS.map((d) => <button key={d} className="chip" aria-pressed={p.dietPrefs.includes(d)} onClick={() => up({ dietPrefs: p.dietPrefs.includes(d) ? p.dietPrefs.filter((x) => x !== d) : [...p.dietPrefs, d] })}>{d}</button>)}
            </div>
          </>
        )}
        {step === 'wearables' && (
          <>
            <h1>Wearables</h1>
            <p className="lead">Which devices do you use? You’ll connect them from Profile.</p>
            <div className="stack" style={{ gap: 8 }}>
              {([['apple_health', 'Apple Health', 'iPhone and Apple Watch', <Heart key="h" size={20} color="#ff2d55" />], ['garmin', 'Garmin Connect', 'Garmin watches and bike computers', <Watch key="w" size={20} color="var(--accent)" />]] as [WearableId, string, string, JSX.Element][]).map(([id, l, d, icon]) => (
                <button key={id} className="opt" aria-pressed={p.wearables.includes(id)} onClick={() => up({ wearables: p.wearables.includes(id) ? p.wearables.filter((x) => x !== id) : [...p.wearables, id] })}>
                  {icon}<div><div className="t">{l}</div><div className="s">{d}</div></div></button>
              ))}
            </div>
          </>
        )}
        {step === 'ready' && (
          <>
            <h1>You’re set{p.name ? `, ${p.name}` : ''}</h1>
            <p className="lead">Start with a clean log, or explore with a demo that fills 60 days of simulated wearable data and sample meals. Simulated data is clearly labeled and can be removed at any time.</p>
          </>
        )}
      </div>

      <div className="stack" style={{ paddingTop: 16 }}>
        {step === 'ready' ? (
          <>
            <button className="btn primary block" onClick={() => complete(p, false)}>Start logging</button>
            <button className="btn block" style={{ color: 'var(--demo)' }} onClick={() => complete(p, true)}><Sparkles size={16} /> Explore with demo data</button>
          </>
        ) : (
          <button className="btn primary block" onClick={next} disabled={ageInvalid}>{step === 'welcome' ? 'Get started' : 'Continue'}</button>
        )}
      </div>
    </div>
  );
}
