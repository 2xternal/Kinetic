import { ChevronRight, User, Target, Palette, Bell, Shield, Link2, BarChart3, UtensilsCrossed, Info } from 'lucide-react';
import { useStore } from '../store/useStore';
import { useNav, type Route } from '../router';
import { useDay } from '../store/selectors';
import { todayKey } from '../lib/dates';
import { formatHeight, kgToDisplay, weightUnit } from '../lib/units';
import { SPORTS } from './profile/options';
import { Toggle } from '../components/ui';

export function Profile() {
  const { profile, connections, updateProfile, settings } = useStore();
  const push = useNav((s) => s.push);
  const today = useDay(todayKey());
  const sport = SPORTS.find((s) => s.value === profile.sport)?.label;
  const connected = Object.values(connections).filter((c) => c.status === 'connected' || c.status === 'demo').length;
  const rows: { icon: JSX.Element; label: string; route: Route; detail?: string }[] = [
    { icon: <User size={17} />, label: 'Personal details', route: { name: 'personal' } },
    { icon: <Target size={17} />, label: 'Goals & targets', route: { name: 'targets' }, detail: `${today.targets.kcal.toLocaleString()} kcal` },
    { icon: <Link2 size={17} />, label: 'Health integrations', route: { name: 'integrations' }, detail: connected ? `${connected} connected` : 'None' },
    { icon: <BarChart3 size={17} />, label: 'Analytics', route: { name: 'analytics' } },
    { icon: <UtensilsCrossed size={17} />, label: 'My foods & recipes', route: { name: 'foods' } },
  ];
  const rows2: typeof rows = [
    { icon: <Palette size={17} />, label: 'Appearance & units', route: { name: 'appearance' }, detail: `${settings.theme[0].toUpperCase()}${settings.theme.slice(1)} · ${profile.units === 'metric' ? 'Metric' : 'Imperial'}` },
    { icon: <Bell size={17} />, label: 'Notifications', route: { name: 'notifications' } },
    { icon: <Shield size={17} />, label: 'Data & privacy', route: { name: 'privacy' }, detail: settings.demoMode ? 'Demo on' : undefined },
    { icon: <Info size={17} />, label: 'About Kinetic', route: { name: 'about' } },
  ];
  const List = ({ items }: { items: typeof rows }) => (
    <div className="card flush">
      {items.map((r) => (
        <button key={r.label} className="li" onClick={() => push(r.route)}>
          <span className="ico">{r.icon}</span><span className="t grow">{r.label}</span>
          {r.detail && <span className="faint" style={{ fontSize: 14 }}>{r.detail}</span>}<ChevronRight size={18} className="faint" />
        </button>
      ))}
    </div>
  );
  const initials = (profile.name || 'Athlete').split(/\s+/).map((p) => p[0]).join('').slice(0, 2).toUpperCase();
  return (
    <div className="screen">
      <div className="topbar"><h1>Profile</h1></div>
      <div className="stack">
        <button className="card row" style={{ textAlign: 'left' }} onClick={() => push({ name: 'personal' })}>
          <span style={{ width: 56, height: 56, borderRadius: 28, background: 'var(--accent-bg)', color: '#fff', display: 'grid', placeItems: 'center', font: '600 20px/1 var(--font-display)' }}>{initials}</span>
          <div className="grow">
            <div style={{ font: '600 19px/1.25 var(--font-display)' }}>{profile.name || 'Your profile'}</div>
            <div className="faint" style={{ fontSize: 14 }}>
              {[sport, profile.age ? `${profile.age} y` : null, profile.heightCm ? formatHeight(profile.heightCm, profile.units) : null, profile.weightKg ? `${kgToDisplay(profile.weightKg, profile.units).toFixed(0)} ${weightUnit(profile.units)}` : null].filter(Boolean).join(' · ')}
            </div>
          </div>
          <ChevronRight size={18} className="faint" />
        </button>
        <div className="card row between">
          <div><div style={{ fontWeight: 600 }}>Athlete performance mode</div><div className="faint" style={{ fontSize: 13 }}>Training/rest day targets, pre/post-workout meals, fueling insights</div></div>
          <Toggle checked={profile.athleteMode} onChange={(v) => updateProfile({ athleteMode: v })} label="Athlete performance mode" />
        </div>
        <List items={rows} />
        <List items={rows2} />
      </div>
    </div>
  );
}
