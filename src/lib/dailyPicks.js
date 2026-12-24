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

const HELP_LIMIT = 2;

/** What a record still needs, in words that finish "Needs ...". */
export function missingFields(item) {
  if (item.kind === 'episode' || item.kind === 'movie') {
    return metadataChecklist(item).filter((field) => !field.done).map((field) => field.label.replace(/^(?!English|Japanese)./, (c) => c.toLowerCase()));
  }
  return [
    !item.name?.ja && 'Japanese name',
    !item.image?.url && 'picture',
    !item.description && 'description',
    !(item.firstAppearance?.entryId || item.firstAppearance?.note) && 'first appearance',
    item.id.startsWith('char-') ? !item.voiceActors?.length && 'voice actors' : !item.howItWorks && 'how it works',
  ].filter(Boolean);
}

/** Records that are nearly finished: only one or two things are missing. */
const nearlyDone = (items) => items.map((item) => ({ id: item.id, item, needs: missingFields(item) }))
  .filter(({ needs }) => needs.length > 0 && needs.length <= HELP_LIMIT);

export function dailyPicks({ entries, characters, gadgets, seed, date = new Date() }) {
  const day = dayNumber(date);
  const pick = (items, name, count) => rotate(items, { seed: `${seed}:${name}`, day, count });
  const illustrated = entries.filter((e) => e.image?.url);
  const written = illustrated.filter((e) => e.summary);
  const [featured = null] = pick(written.length ? written : illustrated, 'featured', 1);
  // Both kinds get a place when they can. The lost 1973 series stays out: almost
  // everything about it is unknown, so it is no quick thing to help with.
  const stories = pick(nearlyDone(entries.filter((e) => e.seriesId !== 'anime-1973')), 'help', 3);
  const others = pick(nearlyDone([...characters, ...gadgets].filter(isNamed)), 'help-others', 3);
  const help = [...stories.slice(0, 2), ...others, ...stories.slice(2)].slice(0, 3);
  return {
    featured,
    episodes: pick(illustrated.filter((e) => e.kind === 'episode' && e.id !== featured?.id), 'episodes', 4),
    character: pick(characters.filter((c) => isNamed(c) && c.image?.url), 'character', 1)[0] ?? null,
    gadget: pick(gadgets.filter((g) => isNamed(g) && g.image?.url), 'gadget', 1)[0] ?? null,
    help,
  };
}
