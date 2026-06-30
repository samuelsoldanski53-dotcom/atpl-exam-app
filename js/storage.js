/* ============================================================
   Storage — autosave to localStorage with namespacing
   ============================================================ */

const Storage = (() => {
  const NS = 'atpl-exam:';

  function set(key, value) {
    try {
      localStorage.setItem(NS + key, JSON.stringify(value));
      return true;
    } catch (e) {
      console.error('Storage set failed', e);
      return false;
    }
  }

  function get(key, fallback = null) {
    try {
      const raw = localStorage.getItem(NS + key);
      if (raw === null) return fallback;
      return JSON.parse(raw);
    } catch (e) {
      console.error('Storage get failed', e);
      return fallback;
    }
  }

  function remove(key) {
    try {
      localStorage.removeItem(NS + key);
    } catch (e) { /* noop */ }
  }

  function clearAll() {
    try {
      Object.keys(localStorage)
        .filter(k => k.startsWith(NS))
        .forEach(k => localStorage.removeItem(k));
    } catch (e) { /* noop */ }
  }

  return { set, get, remove, clearAll };
})();
