import type { StateStorage } from 'zustand/middleware';

/** localStorage with an in-memory fallback (private mode, blocked storage, sandboxed previews). */
const memory = new Map<string, string>();
let persistent = true;

export const safeStorage: StateStorage = {
  getItem(name) {
    try {
      return window.localStorage.getItem(name) ?? memory.get(name) ?? null;
    } catch {
      persistent = false;
      return memory.get(name) ?? null;
    }
  },
  setItem(name, value) {
    memory.set(name, value);
    try {
      window.localStorage.setItem(name, value);
    } catch {
      persistent = false;
    }
  },
  removeItem(name) {
    memory.delete(name);
    try {
      window.localStorage.removeItem(name);
    } catch {
      /* ignore */
    }
  },
};

export const isStoragePersistent = () => persistent;
