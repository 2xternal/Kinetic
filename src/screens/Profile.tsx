import { ChevronRight, User, Target, Palette, Bell, Shield, Link2, BarChart3, UtensilsCrossed, Info, Trophy, LayoutGrid, FileText, HelpCircle, Sparkle, UserCog, Download, Dumbbell } from 'lucide-react';
import { useStore } from '../store/useStore';
import { useNav, type Route } from '../router';
import { useDay } from '../store/selectors';
import { todayKey } from '../lib/dates';
import { formatHeight, kgToDisplay, weightUnit } from '../lib/units';
import { SPORTS } from './profile/options';
import { Toggle } from '../components/ui';
import { APP_VERSION } from '../version';

type Row = { icon: JSX.Element; label: string; route: Route; detail?: string };

export function Profile() {
  const { profile, connections, updateProfile, settings, customFoods, savedMeals } = useStore();
  const push = useNav((s) => s.push);
  const today = useDay(todayKey());
  const sport = SPORTS.find((s) => s.value === profile.sport)?.label;
  const connected = Object.values(connections).filter((c) => c.status === 'connected' || c.status === 'demo').length;
  const hide = settings.hideCalories;
  const groups: [string, Row[]][] = [
    ['You', [
      { icon: <User size={17} />, label: 'Personal details', route: { name: 'personal' } },
      { icon: <Dumbbell size={17} />, label: 'Sport & training', route: { name: 'sport' }, detail: sport },
      { icon: <Target size={17} />, label: 'Nutrition & performance', route: { name: 'targets' }, detail: hide ? 'Calories hidden' : `${today.targets.kcal.toLocaleString()} kcal` },
      { icon: <Trophy size={17} />, label: 'Performance hub', route: { name: 'performance' } },
    ]],
    ['Data', [
      { icon: <Link2 size={17} />, label: 'Health integrations', route: { name: 'integrations' }, detail: connected ? `${connected} connected` : 'None' },
      { icon: <BarChart3 size={17} />, label: 'Analytics', route: { name: 'analytics' } },
      { icon: <UtensilsCrossed size={17} />, label: 'Saved foods & recipes', route: { name: 'foods' }, detail: customFoods.length + savedMeals.length ? String(customFoods.length + savedMeals.length) : undefined },
    ]],
    ['App', [
      { icon: <Palette size={17} />, label: 'Appearance & units', route: { name: 'appearance' }, detail: `${settings.theme[0].toUpperCase()}${settings.theme.slice(1)} · ${profile.units === 'metric' ? 'Metric' : 'Imperial'}` },
      { icon: <LayoutGrid size={17} />, label: 'Dashboard cards', route: { name: 'dashboard' } },
      { icon: <Bell size={17} />, label: 'Notifications', route: { name: 'notifications' } },
    ]],
    ['Privacy & account', [
      { icon: <Shield size={17} />, label: 'Data & privacy', route: { name: 'privacy' }, detail: settings.demoMode ? 'Demo on' : undefined },
      { icon: <Download size={17} />, label: 'Export & delete data', route: { name: 'privacy' } },
      { icon: <UserCog size={17} />, label: 'Account', route: { name: 'account' }, detail: 'Local only' },
      { icon: <FileText size={17} />, label: 'Privacy policy', route: { name: 'policy' } },
    ]],
    ['Support', [
      { icon: <HelpCircle size={17} />, label: 'Help & support', route: { name: 'help' } },
      { icon: <Sparkle size={17} />, label: 'What’s new', route: { name: 'changelog' }, detail: `v${APP_VERSION}` },
      { icon: <Info size={17} />, label: 'About Kinetic', route: { name: 'about' } },
    ]],
  ];
  const initials = (profile.name || 'Athlete').split(/\s+/).map((p) => p[0]).join('').slice(0, 2).toUpperCase();
  const facts = [sport, profile.age ? `${profile.age} y` : null, profile.heightCm ? formatHeight(profile.heightCm, profile.units) : null,
    profile.weightKg && !hide ? `${kgToDisplay(profile.weightKg, profile.units).toFixed(0)} ${weightUnit(profile.units)}` : null].filter(Boolean).join(' · ');
  return (
    <div className="screen">
      <div className="topbar"><h1>Profile</h1></div>
      <div className="stack">
        <button className="card row" style={{ textAlign: 'left' }} onClick={() => push({ name: 'personal' })}>
          <span className="avatar">{profile.avatar ? <img src={profile.avatar} alt="" /> : initials}</span>
          <div className="grow" style={{ minWidth: 0 }}>
            <div style={{ font: '650 19px/1.25 var(--font-display)' }}>{profile.name || 'Your profile'}</div>
            <div className="faint" style={{ fontSize: 14 }}>{facts || 'Add your details'}</div>
          </div>
          <ChevronRight size={18} className="faint" />
        </button>
        <div className="card row between">
          <div><div style={{ fontWeight: 600 }}>Athlete performance mode</div><div className="faint" style={{ fontSize: 13 }}>Training, rest and competition-day targets, workout meals and competition planning</div></div>
          <Toggle checked={profile.athleteMode} onChange={(v) => updateProfile({ athleteMode: v })} label="Athlete performance mode" />
        </div>
        {groups.map(([title, items]) => (
          <section key={title} className="stack tight" aria-label={title}>
            <div className="group-label">{title}</div>
            <div className="card flush">
              {items.map((r) => (
                <button key={r.label} className="li" onClick={() => push(r.route)}>
                  <span className="ico">{r.icon}</span><span className="t grow">{r.label}</span>
                  {r.detail && <span className="faint" style={{ fontSize: 14, whiteSpace: 'nowrap' }}>{r.detail}</span>}<ChevronRight size={18} className="faint" />
                </button>
              ))}
            </div>
          </section>
        ))}
        <div className="hint" style={{ textAlign: 'center', marginTop: 4 }}>Kinetic {APP_VERSION} · Fuel your performance. Train smarter. Recover better.</div>
      </div>
    </div>
  );
}
