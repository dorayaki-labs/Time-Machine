// Entries people suggest that are not in the archive yet. The naming rules live
// with the server code, so the site and the server always agree.
import { findTwin, nameKey, newEntityId } from '../../supabase/functions/_shared/newEntry.js';
import { getCharacters, getEntries, getGadgets, SERIES } from './catalog.js';

const pad = (n) => String(n).padStart(4, '0');
const has = (value) => Boolean(String(value ?? '').trim());
export const NOUNS = { gadget: 'gadget', character: 'character', movie: 'movie', episode: 'episode' };
export const numbered = (entityType) => entityType === 'episode' || entityType === 'movie';
export const entryIdFor = (seriesId, number) => (seriesId === 'movies' ? `movie-${pad(number)}` : `${seriesId}-${pad(number)}`);
export const isNumber = (n) => Number.isInteger(n) && n >= 1 && n <= 9999;

/** The lowest number the catalogue does not have yet. */
export function nextNumber(seriesId) {
  const used = new Set(getEntries(seriesId).map((e) => e.number));
  let n = 1;
  while (used.has(n)) n += 1;
  return n;
}

/** Gives an unsent episode or movie another number, with everything made from it. */
export function renumber(record, seriesId, number) {
  const id = entryIdFor(seriesId, number);
  const next = { ...record, id, number };
  if (record.title?.en === `Episode ${record.number}`) next.title = { ...record.title, en: `Episode ${number}` };
  if (record.segments) next.segments = record.segments.map((s) => ({ ...s, id: `${id}-${String(s.id).split('-').pop()}` }));
  return next;
}

/** What the archive already has under this name or number, or null. */
export function alreadyThere(entityType, seriesId, record) {
  if (!numbered(entityType)) {
    const list = entityType === 'character' ? getCharacters() : getGadgets();
    const id = newEntityId(entityType, record.name?.en);
    return list.find((item) => item.id === id) ?? findTwin(list, record);
  }
  const entries = getEntries(seriesId);
  const sameNumber = entries.find((e) => e.number === record.number);
  if (sameNumber || entityType === 'episode') return sameNumber ?? null;
  const names = [record.title?.en, record.title?.ja].map(nameKey).filter(Boolean);
  return entries.find((e) => [e.title?.en, e.title?.ja].some((name) => names.includes(nameKey(name)))) ?? null;
}

/** What still has to be filled in before it can be sent, in plain words. */
export function stillNeeded(entityType, record) {
  if (numbered(entityType)) {
    const titles = entityType === 'movie' ? [record.title] : (record.segments ?? []).map((s) => s.title);
    if (titles.every((t) => has(t?.en) || has(t?.ja))) return null;
    return entityType === 'movie' ? 'a title' : 'a title for every segment';
  }
  if (!newEntityId(entityType, record.name?.en)) return 'an English name';
  return has(record.description) ? null : 'a description';
}

/** The record as it is sent: names trimmed, id and date precision worked out. */
export function finished(entityType, record) {
  const out = structuredClone(record);
  if (!numbered(entityType)) {
    out.name = { en: out.name.en.trim(), ja: out.name.ja?.trim() || null };
    out.id = newEntityId(entityType, out.name.en);
  } else if (out.release?.date && !out.release.precision) {
    out.release.precision = ['year', 'month', 'day'][String(out.release.date).split('-').length - 1] ?? null;
  }
  return out;
}

export const seriesLabel = (seriesId) => SERIES[seriesId]?.label ?? null;
