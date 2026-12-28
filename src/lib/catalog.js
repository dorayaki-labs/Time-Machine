// The data layer. Everything in the UI reads archive data through this module.
//
// The record files under public/archive/ are the single source of truth: the
// app fetches the small index rosters (id, number, path) once per session and
// then every record file itself, merging each record over its roster entry.
// Editing a record file is therefore visible everywhere, cards, search, the
// detail page: after a refresh, with no second copy to keep in sync.

import { DATA_PATHS, INDEX_PATHS, mergeEntry, recordPath, SERIES, SERIES_IDS } from './entries.js';

export { HISTORICAL_IDS, SERIES, SERIES_IDS } from './entries.js';

const BASE = import.meta.env.BASE_URL || '/';

// ---- where the archive JSON is read from ------------------------------------
//
// The repository is the single source of truth, and JSON commits no longer
// redeploy the site. The browser therefore reads the archive directly from
// GitHub (raw.githubusercontent.com) instead of from the deployed site:
//
//   1. The current HEAD sha of the main branch is resolved once (cached in
//      sessionStorage for 3 minutes) from the GitHub API.
//   2. Every file is fetched from raw.githubusercontent.com with ?v=<sha>.
//      Between commits the sha never changes, so every file is served from
//      the browser cache with zero network requests. After a commit the sha
//      changes, every URL changes, and no stale copy can be served, this is
//      what makes archive edits visible without a rebuild.
//   3. If GitHub cannot be reached, every file falls back to the copy bundled
//      with the deployed site, so the archive keeps working offline.
//
// In dev the site copy is used directly (edits show up instantly, no GitHub
// round trip). VITE_ARCHIVE_REPO / VITE_ARCHIVE_BRANCH override the defaults
// for forks.
const ARCHIVE_REPO = import.meta.env.VITE_ARCHIVE_REPO || 'dorayaki-labs/time-machine';
const ARCHIVE_BRANCH = import.meta.env.VITE_ARCHIVE_BRANCH || 'main';
const SHA_CACHE_KEY = 'tm-archive-head';
// Short on purpose: the HEAD lookup is one tiny unauthenticated API request,
// and this window is how long a visitor can look at a stale archive after a
// commit before a reload / tab focus refreshes it.
const SHA_CACHE_TTL = 45_000;

let resolvedSha = null;

async function archiveHeadSha({ force = false } = {}) {
  if (!force) {
    const cached = sessionStorage.getItem(SHA_CACHE_KEY);
    if (cached) {
      try {
        const { sha, ts } = JSON.parse(cached);
        if (sha && Date.now() - ts < SHA_CACHE_TTL) return sha;
      } catch { /* re-resolve */ }
    }
  }
  const res = await fetch(`https://api.github.com/repos/${ARCHIVE_REPO}/commits/${ARCHIVE_BRANCH}`, {
    headers: { accept: 'application/vnd.github+json' },
    // Never let the HTTP cache answer the freshness question for us.
    cache: 'no-store',
  });
  if (!res.ok) throw new Error(`GitHub API ${res.status}`);
  const sha = (await res.json())?.sha;
  if (!sha) throw new Error('GitHub API returned no sha');
  resolvedSha = sha;
  sessionStorage.setItem(SHA_CACHE_KEY, JSON.stringify({ sha, ts: Date.now() }));
  return sha;
}

let sourcePromise = null;

function archiveSource() {
  if (!sourcePromise) {
    sourcePromise = (async () => {
      if (import.meta.env.DEV) return { prefix: BASE, bust: '' };
      try {
        const sha = await archiveHeadSha();
        return {
          prefix: `https://raw.githubusercontent.com/${ARCHIVE_REPO}/${ARCHIVE_BRANCH}/public`,
          bust: `?v=${sha}`,
        };
      } catch (err) {
        console.warn('Time Machine: archive HEAD unavailable, using the deployed site copy', err);
        return { prefix: BASE, bust: '' };
      }
    })();
  }
  return sourcePromise;
}

/** Drops the resolved archive source so the next load re-resolves HEAD. */
export function resetArchiveSource() {
  sourcePromise = null;
  try { sessionStorage.removeItem(SHA_CACHE_KEY); } catch { /* private mode */ }
}

async function fetchJson(path) {
  const { prefix, bust } = await archiveSource();
  if (prefix !== BASE) {
    try {
      const res = await fetch(`${prefix}/${path}${bust}`, { headers: { accept: 'application/json' } });
      if (res.ok) return res.json();
      console.warn(`Time Machine: ${path} unavailable from GitHub (${res.status}), using the deployed site copy`);
    } catch { /* fall through to the bundled copy */ }
  }
  const response = await fetch(`${BASE}${path}`, { headers: { accept: 'application/json' } });
  if (!response.ok) throw new Error(`Could not load ${path} (${response.status})`);
  return response.json();
}

const state = {
  loaded: false,
  entries: [],
  entriesById: new Map(),
  series: new Map(),
  rawEntries: new Map(),
  characters: [],
  gadgets: [],
  languages: [],
  categories: {},
  relations: null,
};


/** Public URL for a commit in the archive repository (for log links). */
export const commitUrl = (sha) => (sha
  ? `https://github.com/${ARCHIVE_REPO}/commit/${String(sha).slice(0, 40)}` : null);

/**
 * Characters and gadgets come from array files that have historically stored
 * `image` both as a plain URL string and as { url, alt }. Normalise to the
 * object form here so every card and detail page can rely on image.url,
 * the shape mismatch is why some list pages showed no artwork.
 */
function normalizePerson(person) {
  if (!person || typeof person !== 'object') return person;
  let image = { url: null, alt: null };
  if (typeof person.image === 'string') image = { url: person.image, alt: person.name?.en ?? null };
  else if (person.image && typeof person.image === 'object') image = { url: person.image.url ?? null, alt: person.image.alt ?? null };
  return { ...person, image };
}

/** A record file, possibly half edited, in the shape the cards expect. */
export function previewRecord(entityType, id, record) {
  if (entityType === 'character' || entityType === 'gadget') return normalizePerson(record);
  const seriesId = entityType === 'movie' ? 'movies' : id.split('-').slice(0, 2).join('-');
  const meta = SERIES[seriesId] ?? SERIES['anime-2005'];
  const number = Number(id.split('-').pop()) || record.number || 0;
  return mergeEntry({ id, number, path: '' }, record, SERIES[seriesId] ? seriesId : 'anime-2005', meta);
}

/** Every file of the archive, one by one: { path: content }. The slow way, for
 *  when the packed archive cannot be used (see startCatalog). */
async function fetchAll() {
  const files = {};
  const get = async (path) => { files[path] = await fetchJson(path); };
  await Promise.all([...Object.values(INDEX_PATHS), ...DATA_PATHS].map(get));
  // A missing or damaged record fails alone: that entry shows up as an untitled
  // skeleton instead of taking the whole archive down.
  await Promise.all(Object.entries(INDEX_PATHS).flatMap(([id, path]) => (files[path].entries ?? []).map((line) => get(recordPath(id, line))
    .catch((error) => console.warn(`Time Machine: record for ${line.id} could not be loaded`, error)))));
  return files;
}

/** The catalogue made from the files. Built completely off to the side and
 *  swapped in at once, so nothing ever sees half of it. */
function assemble(files, { cardsOnly = false } = {}) {
  const entries = [];
  const entriesById = new Map();
  const series = new Map();
  // Raw record files, exactly as stored in the repository. Editors commit
  // against THESE: merged entries carry derived fields (path, kind, forced
  // arrays, normalized sources) that never exist in the file, so using one
  // as an edit base fails the server's concurrency check.
  const rawEntries = new Map();
  for (const [id, meta] of Object.entries(SERIES)) {
    const index = files[INDEX_PATHS[id]] ?? {};
    const seriesEntries = (index.entries ?? []).map((line) => {
      const record = files[recordPath(id, line)];
      if (record && !cardsOnly) rawEntries.set(line.id, record);
      return mergeEntry(line, record, id, meta);
    });
    for (const entry of seriesEntries) entriesById.set(entry.id, entry);
    series.set(id, { ...meta, title: index.title ?? meta.label, description: index.description ?? '', entries: seriesEntries });
    entries.push(...seriesEntries);
  }
  return {
    loaded: true, entries, entriesById, series, rawEntries, relations: null,
    characters: (files['data/characters.json'] ?? []).map(normalizePerson),
    gadgets: (files['data/gadgets.json'] ?? []).map(normalizePerson),
    languages: files['data/languages.json'] ?? [],
    categories: files['data/categories.json'] ?? {},
  };
}

// ---- loading, the visible part first ----------------------------------------
//
//   1. The page itself carries every card (title, date, picture): the lists and
//      the home page are there at once. Written into index.html by the build.
//   2. In the background, the details: the whole archive as one small file.
//   3. Then one question to GitHub: what changed since that build? Only those
//      files are fetched, so edits still show up without a new deploy.
//
// While developing, and in the desktop app, there is no packed archive: then
// every file is fetched as before.

let files = null; // the archive as it is on screen, by path
let commit = null; // the commit those files are from
let status = { ready: false, full: false, settled: false, error: null, version: 0 };
const listeners = new Set();

/** ready: the cards are there. full: the details too. settled: and nothing newer
 *  is on its way. */
export const catalogStatus = () => status;
export const watchCatalog = (listener) => { listeners.add(listener); return () => listeners.delete(listener); };
const tell = (change) => { status = { ...status, ...change, version: status.version + 1 }; listeners.forEach((listener) => listener()); };

function show(next, from) {
  files = next;
  commit = from;
  Object.assign(state, assemble(files));
}

async function loadEverything() {
  resetArchiveSource(); // or the same old copy is read again
  const next = await fetchAll();
  const before = files ?? {};
  const changed = [...new Set([...Object.keys(before), ...Object.keys(next)])].some((path) => JSON.stringify(before[path]) !== JSON.stringify(next[path]));
  show(next, resolvedSha);
  return changed;
}

const ARCHIVE_FILE = /^public\/((?:archive|data)\/.+\.json)$/;

/** Brings the archive up to date. Resolves to whether anything changed. */
async function sync() {
  if (import.meta.env.DEV || !commit) return loadEverything();
  const response = await fetch(`https://api.github.com/repos/${ARCHIVE_REPO}/compare/${commit}...${ARCHIVE_BRANCH}?at=${Date.now()}`, {
    headers: { accept: 'application/vnd.github+json' }, cache: 'no-store', signal: AbortSignal.timeout(8000),
  });
  // GitHub does not know this build's commit: nothing to compare with.
  if (response.status === 404) return loadEverything();
  if (!response.ok) throw new Error(`GitHub API ${response.status}`);
  const news = await response.json();
  if (news.status === 'identical' || news.status === 'behind') return false;
  // Too much for one answer, or a different line of history.
  if (news.status !== 'ahead' || news.files.length >= 300 || news.total_commits > news.commits.length) return loadEverything();
  const head = news.commits.at(-1).sha;
  const next = { ...files };
  let changed = false;
  await Promise.all(news.files.map(async (file) => {
    const old = ARCHIVE_FILE.exec(file.previous_filename ?? '')?.[1];
    if (old) { delete next[old]; changed = true; }
    const path = ARCHIVE_FILE.exec(file.filename)?.[1];
    if (!path) return;
    changed = true;
    if (file.status === 'removed') { delete next[path]; return; }
    const res = await fetch(`https://raw.githubusercontent.com/${ARCHIVE_REPO}/${head}/public/${path}`, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) throw new Error(`${path} (${res.status})`);
    next[path] = await res.json();
  }));
  if (changed) show(next, head); else commit = head;
  return changed;
}

let syncing = null;
/** Checks for newer data and shows it. One at a time. */
export function reloadCatalog() {
  syncing ??= sync().then((changed) => { if (changed) tell({ ready: true, full: true, settled: true, error: null }); return changed; })
    .finally(() => { syncing = null; });
  return syncing;
}

function packed() {
  try { return JSON.parse(document.getElementById('tm-archive')?.textContent ?? 'null'); } catch { return null; }
}

let started = null;
/** Starts loading, once. The cards are in place when this returns. */
export function startCatalog() {
  started ??= (() => {
    const pack = packed();
    if (pack) {
      Object.assign(state, assemble(pack.cards, { cardsOnly: true }));
      status = { ...status, ready: true };
    }
    return (async () => {
      try {
        if (!pack) throw null;
        const response = await fetch(pack.file, { signal: AbortSignal.timeout(20_000) });
        if (!response.ok) throw new Error(`${pack.file} (${response.status})`);
        show(await response.json(), pack.commit);
      } catch (problem) {
        if (problem) console.warn('Time Machine: the packed archive is unavailable, fetching every file', problem);
        try { await loadEverything(); } catch (error) { tell({ error, settled: true }); return; }
        tell({ ready: true, full: true, settled: true });
        return;
      }
      tell({ full: true });
      // Without an answer from GitHub, what the site came with stays.
      await reloadCatalog().catch((error) => console.warn('Time Machine: could not check for newer data', error));
      if (!status.settled) tell({ settled: true });
    })();
  })();
  return started;
}

/** Resolves once the newest data is here, for the editors: an edit has to start
 *  from the record as it is now. Never waits forever. */
export function whenFresh() {
  if (status.settled) return Promise.resolve();
  return Promise.race([startCatalog(), new Promise((resolve) => setTimeout(resolve, 12_000))]);
}

export const getSeries = (seriesId) => state.series.get(seriesId)
  ?? { ...SERIES[seriesId], title: SERIES[seriesId].label, description: '', entries: [] };
export const getEntries = (seriesId) => getSeries(seriesId).entries;
export const getAllEntries = () => state.entries;
export const getEntry = (id) => state.entriesById.get(id) ?? null;

/**
 * The RAW record file behind an entry id, exactly as stored in the repository
 * (no roster merge, no derived fields). This is what editing and committing
 * must round-trip through. Null when the id is unknown or its file failed to
 * load.
 */
export const getRawEntry = (id) => state.rawEntries.get(id) ?? null;

/** Previous and next documented entry in the same catalogue. Gaps in numbering are fine. */
export function getNeighbors(entry) {
  const list = [...getEntries(entry.seriesId)].sort((a, b) => a.number - b.number);
  const i = list.findIndex((e) => e.id === entry.id);
  return { previous: i > 0 ? list[i - 1] : null, next: i >= 0 && i < list.length - 1 ? list[i + 1] : null };
}

/** Newest entries first, interleaved across the main catalogues so no single one dominates. */
export function getRecentlyAdded(limit = 8) {
  const groups = SERIES_IDS.map((id) =>
    [...getEntries(id)].sort((a, b) => (b.updatedAt ?? '').localeCompare(a.updatedAt ?? '') || b.number - a.number));
  const out = [];
  for (let i = 0; out.length < limit && groups.some((g) => i < g.length); i += 1) {
    for (const g of groups) if (g[i] && out.length < limit) out.push(g[i]);
  }
  return out;
}

// ---------- characters, gadgets, languages, categories ----------
export const getCharacters = () => state.characters;
export const getCharacter = (id) => state.characters.find((c) => c.id === id) ?? null;
export const getGadgets = () => state.gadgets;
export const getGadget = (id) => state.gadgets.find((g) => g.id === id) ?? null;
export const getLanguages = () => state.languages;
export const getLanguage = (code) => state.languages.find((l) => l.code === code) ?? null;
export const languageName = (code) => getLanguage(code)?.name ?? code;
export const getCategories = () => state.categories;

const labelFrom = (list, id) => list.find((x) => x.id === id)?.label ?? id;
export const characterCategoryLabel = (id) => labelFrom(state.categories.characterCategories ?? [], id);
export const metadataStatusLabel = (id) => labelFrom(state.categories.metadataStatuses ?? [], id);
export const sourceStatusLabel = (id) => labelFrom(state.categories.sourceStatuses ?? [], id);
export const sourceTypeLabel = (id) => labelFrom(state.categories.sourceTypes ?? [], id);

export const PRESERVATION_STATUSES = [
  { id: 'extant', label: 'Survives' },
  { id: 'partial', label: 'Partially survives' },
  { id: 'lost', label: 'Lost' },
];
export const preservationLabel = (id) => labelFrom(PRESERVATION_STATUSES, id);

// ---------- relationships (derived from IDs in the records) ----------
function buildRelations() {
  if (state.relations) return state.relations;
  const byCharacter = new Map();
  const byGadget = new Map();
  const push = (map, key, entry) => {
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(entry);
  };
  for (const e of state.entries) {
    e.characters.forEach((id) => push(byCharacter, id, e));
    e.gadgets.forEach((id) => push(byGadget, id, e));
  }
  state.relations = { byCharacter, byGadget };
  return state.relations;
}

function split(entries) {
  const sorted = [...entries].sort((a, b) => a.number - b.number);
  return {
    all: sorted,
    movies: sorted.filter((e) => e.kind === 'movie'),
    episodes: sorted.filter((e) => e.kind === 'episode'),
    bySeries: (id) => sorted.filter((e) => e.seriesId === id),
  };
}

export const getEntriesForCharacter = (id) => split(buildRelations().byCharacter.get(id) ?? []);
export const getEntriesForGadget = (id) => split(buildRelations().byGadget.get(id) ?? []);

/** Which catalogues (and which movies) a character or gadget appears in. */
export function getAppearanceSummary(kind, id) {
  const { byCharacter, byGadget } = buildRelations();
  const entries = (kind === 'character' ? byCharacter : byGadget).get(id) ?? [];
  return {
    series: new Set(entries.map((e) => e.seriesId)),
    movies: new Set(entries.filter((e) => e.kind === 'movie').map((e) => e.id)),
  };
}

/** Gadgets that most often share an entry with this character. */
export function getGadgetsForCharacter(characterId, limit = 6) {
  const counts = new Map();
  for (const e of buildRelations().byCharacter.get(characterId) ?? []) {
    e.gadgets.forEach((g) => counts.set(g, (counts.get(g) ?? 0) + 1));
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, limit).map(([id]) => getGadget(id)).filter(Boolean);
}

/** Gadgets that appear together with this one. */
export function getRelatedGadgets(gadgetId, limit = 4) {
  const counts = new Map();
  for (const e of buildRelations().byGadget.get(gadgetId) ?? []) {
    e.gadgets.filter((g) => g !== gadgetId).forEach((g) => counts.set(g, (counts.get(g) ?? 0) + 1));
  }
  return state.gadgets
    .filter((g) => g.id !== gadgetId)
    .map((g) => ({ g, score: counts.get(g.id) ?? 0 }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((x) => x.g);
}

/** Movies similar to this one by shared gadgets and characters. */
export function getRelatedMovies(movieEntry, limit = 4) {
  return getEntries('movies')
    .filter((m) => m.id !== movieEntry.id)
    .map((m) => ({
      m,
      score: m.gadgets.filter((g) => movieEntry.gadgets.includes(g)).length * 2 + m.characters.filter((c) => movieEntry.characters.includes(c)).length,
    }))
    .sort((a, b) => b.score - a.score || Math.abs(a.m.number - movieEntry.number) - Math.abs(b.m.number - movieEntry.number))
    .slice(0, limit)
    .map((x) => x.m);
}

// ---------- titles ----------
const titleText = (t) => (typeof t === 'string' ? t : t?.en || t?.ja || '');

/** True when the entry is a multi-segment broadcast episode. */
export const isMultiSegment = (entry) => Array.isArray(entry?.segments) && entry.segments.length > 1;

/**
 * The title to display: English first, Japanese as the fallback.
 *
 * A multi-segment broadcast episode is named by its episode-level `title`
 * ("Episode 1", the broadcast name stored on the record). When a record has
 * no stored name, it leads with its FIRST story's name, the episode has no
 * umbrella title of its own, and joining every segment ("A, B, C") read as
 * one long invented title everywhere the name appears. The remaining stories
 * stay visible on the episode page (segment switcher, segments list).
 *
 * Single-segment episodes keep showing the story's own title: with exactly
 * one story, the segment title IS the episode's name in practice.
 */
export function displayTitle(entry) {
  if (isMultiSegment(entry)) {
    const own = titleText(entry?.title);
    if (own) return own;
    const names = (entry.segments ?? [])
      .map((seg) => titleText(seg.title))
      .filter(Boolean);
    if (names.length) return names[0];
    return `Episode #${entry.number}`;
  }
  return titleText(entry?.segments?.[0]?.title)
    || titleText(entry?.title)
    || 'Untitled entry';
}

/** The Japanese title as a secondary line, or null when there is nothing distinct to show. */
export function secondaryTitle(entry) {
  if (isMultiSegment(entry)) return null;
  const t = entry?.title ?? entry?.segments?.[0]?.title;
  if (!t || typeof t === 'string') return null;
  return t.en && t.ja ? t.ja : null;
}

/**
 * All text a catalogue search should match for this entry: the display title
 * plus every segment's titles and synopses, so searching for one story inside
 * a multi-segment broadcast still finds the episode.
 */
export function entrySearchTerms(entry) {
  const titles = [titleText(entry?.title), ...entry?.alternateTitles ?? []];
  for (const seg of entry?.segments ?? []) {
    titles.push(titleText(seg.title), ...seg.alternateTitles ?? [], seg.summary ?? '', seg.description ?? '');
  }
  return titles;
}

/** The display title of one segment (falls back to a generic label). */
export function segmentTitle(entry, index) {
  const seg = entry?.segments?.[index];
  return (seg && titleText(seg.title)) || `Segment ${(seg?.segmentNumber ?? index + 1)}`;
}
