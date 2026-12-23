// Daily picks for signed-in people. Pure and predictable: the same person gets
// the same picks all day, and nothing repeats until its whole list has had a
// turn. No server and no stored state.
import { metadataChecklist } from './records.js';

const hash = (value) => {
  let h = 2166136261;
  for (const char of String(value)) h = Math.imul(h ^ char.codePointAt(0), 16777619);
  return h >>> 0;
};

/** Days since 1970 on the visitor's own calendar, so picks change at midnight. */
export const dayNumber = (date = new Date()) => Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000);

/** `count` items for this day, moving through a personal shuffle of the list. */
export function rotate(items, { seed, day, count = 1 }) {
  const order = [...items].sort((a, b) => hash(`${seed}:${a.id}`) - hash(`${seed}:${b.id}`) || a.id.localeCompare(b.id));
  const take = Math.min(count, order.length);
  const start = order.length ? (day * take) % order.length : 0;
  return Array.from({ length: take }, (_, i) => order[(start + i) % order.length]);
}

const isNamed = (item) => !/^(Character|Gadget) \d+$/.test(item.name?.en ?? '');

const missing = (entry, label) => metadataChecklist(entry).some((field) => field.label === label && !field.done);

export function dailyPicks({ entries, characters, gadgets, seed, date = new Date() }) {
  const day = dayNumber(date);
  const pick = (items, name, count) => rotate(items, { seed: `${seed}:${name}`, day, count });
  const illustrated = entries.filter((e) => e.image?.url);
  const written = illustrated.filter((e) => e.summary);
  const [featured = null] = pick(written.length ? written : illustrated, 'featured', 1);
  return {
    featured,
    episodes: pick(illustrated.filter((e) => e.kind === 'episode' && e.id !== featured?.id), 'episodes', 4),
    character: pick(characters.filter((c) => isNamed(c) && c.image?.url), 'character', 1)[0] ?? null,
    gadget: pick(gadgets.filter((g) => isNamed(g) && g.image?.url), 'gadget', 1)[0] ?? null,
    help: pick(entries.filter((e) => e.kind === 'episode' && (missing(e, 'Summary') || missing(e, 'Main image'))), 'help', 3)
      .map((entry) => ({ entry, needs: missing(entry, 'Main image') ? 'picture' : 'summary' })),
  };
}
