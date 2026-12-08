import { create } from 'zustand';

export type Tab = 'home' | 'nutrition' | 'add' | 'activity' | 'profile';
export type Route =
  | { name: 'analytics' }
  | { name: 'integrations' }
  | { name: 'personal' }
  | { name: 'targets' }
  | { name: 'appearance' }
  | { name: 'notifications' }
  | { name: 'privacy' }
  | { name: 'foods' }
  | { name: 'about' }
  | { name: 'performance' }
  | { name: 'sport' }
  | { name: 'dashboard' }
  | { name: 'policy' }
  | { name: 'help' }
  | { name: 'changelog' }
  | { name: 'account' };

const TABS: Tab[] = ['home', 'nutrition', 'add', 'activity', 'profile'];

function fromHash(): Tab {
  const h = (typeof location !== 'undefined' ? location.hash.slice(1) : '') as Tab;
  return TABS.includes(h) ? h : 'home';
}

interface Nav {
  tab: Tab;
  stack: Route[];
  setTab(t: Tab): void;
  push(r: Route): void;
  pop(): void;
}

export const useNav = create<Nav>((set) => ({
  tab: fromHash(),
  stack: [],
  setTab(tab) {
    set({ tab, stack: [] });
    try {
      if (location.hash.slice(1) !== tab) history.replaceState(null, '', `#${tab}`);
    } catch { /* sandboxed */ }
    window.scrollTo({ top: 0 });
  },
  push(r) {
    set((s) => ({ stack: [...s.stack, r] }));
    window.scrollTo({ top: 0 });
  },
  pop: () => set((s) => ({ stack: s.stack.slice(0, -1) })),
}));

if (typeof window !== 'undefined') {
  window.addEventListener('hashchange', () => {
    const t = fromHash();
    if (useNav.getState().tab !== t) useNav.setState({ tab: t, stack: [] });
  });
}
