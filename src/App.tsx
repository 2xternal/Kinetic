import { useEffect } from 'react';
import { Home as HomeIcon, Apple, Plus, Activity as ActivityIcon, User } from 'lucide-react';
import { useStore } from './store/useStore';
import { useNav, type Tab } from './router';
import { Home } from './screens/Home';
import { Nutrition } from './screens/Nutrition';
import { AddFood } from './screens/AddFood';
import { Activity } from './screens/Activity';
import { Profile } from './screens/Profile';
import { Analytics } from './screens/Analytics';
import { Integrations } from './screens/Integrations';
import { Onboarding } from './screens/Onboarding';
import { PersonalScreen, TargetsScreen, AppearanceScreen, NotificationsScreen, PrivacyScreen, FoodsScreen, AboutScreen } from './screens/Settings';
import { ErrorBoundary } from './components/ErrorBoundary';

function useTheme() {
  const theme = useStore((s) => s.settings.theme);
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'system') root.removeAttribute('data-theme');
    else root.setAttribute('data-theme', theme);
  }, [theme]);
}

const TABS: { id: Tab; label: string; icon: typeof HomeIcon }[] = [
  { id: 'home', label: 'Home', icon: HomeIcon },
  { id: 'nutrition', label: 'Nutrition', icon: Apple },
  { id: 'add', label: 'Add Food', icon: Plus },
  { id: 'activity', label: 'Activity', icon: ActivityIcon },
  { id: 'profile', label: 'Profile', icon: User },
];

export default function App() {
  useTheme();
  const onboarded = useStore((s) => s.onboarded);
  const { tab, stack, setTab } = useNav();
  const top = stack[stack.length - 1];

  if (!onboarded) return <ErrorBoundary><Onboarding /></ErrorBoundary>;

  let screen: JSX.Element;
  if (top) {
    screen = {
      analytics: <Analytics />, integrations: <Integrations />, personal: <PersonalScreen />, targets: <TargetsScreen />,
      appearance: <AppearanceScreen />, notifications: <NotificationsScreen />, privacy: <PrivacyScreen />, foods: <FoodsScreen />, about: <AboutScreen />,
    }[top.name];
  } else {
    screen = { home: <Home />, nutrition: <Nutrition />, add: <AddFood />, activity: <Activity />, profile: <Profile /> }[tab];
  }

  return (
    <div className="app">
      <main key={top ? `${tab}-${top.name}-${stack.length}` : tab}>
        <ErrorBoundary>{screen}</ErrorBoundary>
      </main>
      <div className="tabbar">
        <nav aria-label="Main">
          {TABS.map((t) =>
            t.id === 'add' ? (
              <button key={t.id} className="tab-add" aria-label="Add food" aria-current={tab === 'add' && !top ? 'page' : undefined} onClick={() => setTab('add')}>
                <Plus size={28} strokeWidth={2.5} />
              </button>
            ) : (
              <button key={t.id} className="tab" aria-current={tab === t.id && !top ? 'page' : undefined} onClick={() => setTab(t.id)}>
                <t.icon size={23} strokeWidth={tab === t.id ? 2.3 : 1.8} />
                {t.label}
              </button>
            ),
          )}
        </nav>
      </div>
      <Toasts />
    </div>
  );
}

function Toasts() {
  const toasts = useStore((s) => s.toasts);
  const dismiss = useStore((s) => s.dismissToast);
  return (
    <div className="toasts" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className="toast" role="status">
          <span>{t.message}</span>
          {t.undo && <button onClick={() => { t.undo!(); dismiss(t.id); }}>Undo</button>}
        </div>
      ))}
    </div>
  );
}
