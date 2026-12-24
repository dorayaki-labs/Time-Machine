// Unfinished edits, kept in this browser so that a power cut, a crash or a
// closed tab never costs anyone their typing. They go away once the edit is
// sent or thrown away, and by themselves after a month.
const PREFIX = 'tm-draft:';
const MAX_AGE = 30 * 86_400_000;

export function readDraft(key) {
  try {
    const saved = JSON.parse(localStorage.getItem(PREFIX + key));
    if (!saved?.record || typeof saved.record !== 'object') return null;
    if (Date.now() - saved.at < MAX_AGE) return saved;
    dropDraft(key);
  } catch { /* unreadable or blocked: there is simply no draft */ }
  return null;
}

/** False when the browser has no room or does not allow saving. */
export function keepDraft(key, draft) {
  try { localStorage.setItem(PREFIX + key, JSON.stringify({ ...draft, at: Date.now() })); return true; } catch { return false; }
}

export function dropDraft(key) {
  try { localStorage.removeItem(PREFIX + key); } catch { /* nothing was kept either */ }
}

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

/**
 * Puts someone's unfinished edit onto a record that changed in the meantime.
 * What only one side changed is taken from that side. Where both changed the
 * same thing the edit wins, and `clashes` says where.
 */
export function mergeEdit(base, mine, now) {
  const clashes = [];
  const merge = (b, m, n, path) => {
    if (same(m, n) || same(b, m)) return n;
    if (same(b, n)) return m;
    if (isObject(b) && isObject(m) && isObject(n)) {
      const out = {};
      for (const key of new Set([...Object.keys(n), ...Object.keys(m)])) {
        const value = merge(b[key], m[key], n[key], path ? `${path}.${key}` : key);
        if (value !== undefined) out[key] = value;
      }
      return out;
    }
    // Lists of the same length, such as segments, are compared one by one.
    if ([b, m, n].every(Array.isArray) && b.length === m.length && b.length === n.length && b.some(isObject)) {
      return b.map((item, i) => merge(item, m[i], n[i], `${path}.${i + 1}`));
    }
    clashes.push(path);
    return m;
  };
  return { record: merge(base, mine, now, ''), clashes };
}
