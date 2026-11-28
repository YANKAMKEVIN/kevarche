import type { SlotStore } from '../core/save';

/** localStorage protégé (navigation privée, quota) avec repli en mémoire. */
export function safeStore(): SlotStore {
  const mem = new Map<string, string>();
  const ls = ((): Storage | null => {
    try {
      const s = window.localStorage;
      s.setItem('kevarche.test', '1');
      s.removeItem('kevarche.test');
      return s;
    } catch {
      return null;
    }
  })();
  return {
    getItem: (k) => {
      try {
        return ls ? ls.getItem(k) : (mem.get(k) ?? null);
      } catch {
        return mem.get(k) ?? null;
      }
    },
    setItem: (k, v) => {
      try {
        if (ls) ls.setItem(k, v);
        else mem.set(k, v);
      } catch {
        mem.set(k, v);
        throw new Error('quota');
      }
    },
    removeItem: (k) => {
      try {
        ls?.removeItem(k);
      } catch {
        /* rien */
      }
      mem.delete(k);
    },
  };
}
