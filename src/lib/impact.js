// What someone's accepted contributions added to the archive. Pure, so the
// numbers can be tested: nothing is estimated, and a detail only counts when it
// was empty before the edit and is still filled in today.
import { missingFields } from './dailyPicks.js';
import { metadataChecklist } from './records.js';
import { dayKey } from './profileStats.js';

const DAY = 86_400_000;
const PERSON = /^(char|gadget)-/;

export function entityTypeOf(id) {
  if (/^movie-/.test(id)) return 'movie';
  if (/^anime-/.test(id)) return 'episode';
  return /^char-/.test(id) ? 'character' : /^gadget-/.test(id) ? 'gadget' : null;
}

/** Every detail a record can have, as { label, done }. */
function details(item) {
  if (!PERSON.test(item.id)) return metadataChecklist(item);
  const missing = new Set(missingFields(item));
  return ['Japanese name', 'picture', 'description', 'first appearance', item.id.startsWith('char-') ? 'voice actors' : 'how it works']
    .map((label) => ({ label, done: !missing.has(label) }));
}

const NAMES = { 'Main image': 'Pictures', picture: 'Pictures', Summary: 'Summaries', description: 'Descriptions', 'English title': 'English titles', 'Japanese title': 'Japanese titles', 'Japanese name': 'Japanese names', 'Release date': 'Dates', Runtime: 'Runtimes', 'first appearance': 'First appearances', 'voice actors': 'Voice actors', 'how it works': 'How it works' };
const plural = (label) => NAMES[label] ?? label;

/** Longest run of days in a row, and the run that is still going today. */
export function streaks(activity, today = new Date()) {
  const days = [...activity.keys()].filter((key) => activity.get(key) > 0).sort().map((key) => Math.round(Date.parse(`${key}T00:00:00Z`) / DAY));
  let longest = 0; let run = 0;
  days.forEach((day, i) => { run = i && day === days[i - 1] + 1 ? run + 1 : 1; longest = Math.max(longest, run); });
  const now = Math.round(Date.parse(`${dayKey(today)}T00:00:00Z`) / DAY);
  // Not having done anything yet today does not end a run.
  const current = days.length && now - days.at(-1) <= 1 ? run : 0;
  return { longest, current };
}

/**
 * `catalogue` is every merged entry, character and gadget; `shape` turns a raw
 * record file into the same form (catalog.js previewRecord).
 */
export function archiveImpact({ rows, activity, catalogue, shape, today }) {
  const now = new Map(catalogue.map((item) => [item.id, details(item)]));
  const total = [...now.values()].reduce((sum, list) => sum + list.length, 0);
  const filled = new Set();
  const improved = new Set();

  for (const row of rows ?? []) {
    if (row.status !== 'accepted') continue;
    const id = row.payload?.record?.id ?? row.entry_id;
    if (!id || !now.has(id)) continue;
    improved.add(id);
    const { record, baseRecord } = row.payload ?? {};
    let added = [];
    if (record && !baseRecord && (row.patch_mode ?? row.proposed_patch?.mode) === 'create') {
      // A brand-new entry: everything in it was added.
      try { added = details(shape(entityTypeOf(id), id, record)).filter((f) => f.done).map((f) => f.label); } catch { /* counts as an improvement */ }
    } else if (record && baseRecord) {
      try {
        const before = new Set(details(shape(entityTypeOf(id), id, baseRecord)).filter((f) => f.done).map((f) => f.label));
        added = details(shape(entityTypeOf(id), id, record)).filter((f) => f.done && !before.has(f.label)).map((f) => f.label);
      } catch { /* a record in a shape from long ago: the edit still counts as an improvement */ }
    } else if (row.type === 'images') added = [row.payload?.kind === 'screenshot' ? 'Screenshots' : 'Main image'];
    for (const label of added) if (now.get(id).some((f) => f.label === label && f.done)) filled.add(`${id}|${label}`);
  }

  const kinds = new Map();
  for (const key of filled) { const name = plural(key.split('|')[1]); kinds.set(name, (kinds.get(name) ?? 0) + 1); }
  const [bestDay = null, bestCount = 0] = [...(activity ?? [])].sort((a, b) => b[1] - a[1] || b[0].localeCompare(a[0]))[0] ?? [];
  return {
    filled: filled.size, total, percent: total ? (filled.size / total) * 100 : 0,
    improved: improved.size, entries: now.size,
    kinds: [...kinds].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])),
    bestDay, bestCount, ...streaks(activity ?? new Map(), today),
  };
}

/** "2.4%", and never a "0.0%" for someone who did add something. */
export const percentText = (value) => (value > 0 && value < 0.1 ? 'less than 0.1%' : `${value.toFixed(1)}%`);
