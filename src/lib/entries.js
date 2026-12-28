// What the catalogues are, and how a record file becomes an entry. Pure: the site
// uses it, and so does the build when it packs the archive (scripts/pack-archive.mjs).
import { normalizeSources, availabilityFor } from './sources.js';
import { computeStatus } from './records.js';

export const SERIES = {
  'anime-1979': { id: 'anime-1979', kind: 'episode', label: 'Anime (1979)', short: '1979', basePath: '/anime/1979', historical: false, yearsCovered: '1979–2005' },
  'anime-2005': { id: 'anime-2005', kind: 'episode', label: 'Anime (2005)', short: '2005', basePath: '/anime/2005', historical: false, yearsCovered: '2005–Present' },
  movies: { id: 'movies', kind: 'movie', label: 'Movies', short: 'Movies', basePath: '/movies', historical: false, yearsCovered: '1980–Present' },
  'anime-1973': { id: 'anime-1973', kind: 'episode', label: 'Anime (1973)', short: '1973', basePath: '/historical/1973', historical: true, yearsCovered: '1973–1974' },
};
export const SERIES_IDS = ['anime-1979', 'anime-2005', 'movies'];
export const HISTORICAL_IDS = ['anime-1973'];

export const INDEX_PATHS = {
  'anime-1979': 'archive/anime-1979/index.json',
  'anime-2005': 'archive/anime-2005/index.json',
  movies: 'archive/movies/index.json',
  'anime-1973': 'archive/historical/anime-1973/index.json',
};

/** Where the record file behind a line of an index is. */
export const recordPath = (seriesId, rosterEntry) => `archive/${SERIES[seriesId].historical ? 'historical/' : ''}${seriesId}/${rosterEntry.path}`;
export const DATA_PATHS = ['data/characters.json', 'data/gadgets.json', 'data/languages.json', 'data/categories.json'];

/**
 * Normalizes the segments of an episode entry (schema 4). Legacy schema-3
 * episode records carried the single story directly on the record, those are
 * synthesized into one segment so the whole app can rely on the same shape.
 * Movies have no segments (they are single stories) and return undefined.
 */
function normalizeSegments(entry) {
  if (entry.kind !== 'episode') return undefined;
  const raw = Array.isArray(entry.segments) && entry.segments.length ? entry.segments : [{
    title: entry.title, alternateTitles: entry.alternateTitles, summary: entry.summary,
    description: entry.description, image: entry.image, screenshots: entry.screenshots,
    characters: entry.characters, gadgets: entry.gadgets, voiceActors: entry.voiceActors,
    durationMinutes: entry.durationMinutes,
  }];
  const segments = raw.map((s, i) => {
    const image = s?.image && typeof s?.image === 'object'
      ? s.image
      : typeof s?.image === 'string' ? { url: s.image, alt: null } : { url: null, alt: null };
    return {
      id: typeof s?.id === 'string' && s.id ? s.id : `${entry.id}-${String(i + 1).padStart(2, '0')}`,
      segmentNumber: Number.isInteger(s?.segmentNumber) ? s.segmentNumber : i + 1,
      title: s?.title && typeof s?.title === 'object' ? s.title
        : typeof s?.title === 'string' ? { en: s.title, ja: null } : { en: '', ja: null },
      alternateTitles: Array.isArray(s?.alternateTitles) ? s.alternateTitles : [],
      summary: typeof s?.summary === 'string' ? s.summary : null,
      description: typeof s?.description === 'string' ? s.description : null,
      image,
      screenshots: Array.isArray(s?.screenshots)
        ? s.screenshots.filter((shot) => shot && typeof shot === 'object' && (shot.url || shot.data))
        : [],
      characters: Array.isArray(s?.characters) ? s.characters : [],
      gadgets: Array.isArray(s?.gadgets) ? s.gadgets : [],
      voiceActors: Array.isArray(s?.voiceActors) ? s.voiceActors : [],
      durationMinutes: Number.isInteger(s?.durationMinutes) ? s.durationMinutes : null,
    };
  });
  // Story fields live on the segments; the merged entry carries the unions so
  // filters, relations and statistics keep working without segment plumbing.
  entry.characters = [...new Set(segments.flatMap((s) => s.characters))];
  entry.gadgets = [...new Set(segments.flatMap((s) => s.gadgets))];
  entry.voiceActors = segments.flatMap((s) => s.voiceActors);
  entry.screenshots = segments.flatMap((s) => s.screenshots);
  entry.alternateTitles = [...new Set(segments.flatMap((s) => s.alternateTitles))];
  // Episode cover and synopsis fallback: the first segment that has one.
  entry.image = segments.find((s) => s.image?.url)?.image ?? segments[0]?.image ?? { url: null, alt: null };
  entry.summary = segments.find((s) => s.summary)?.summary ?? null;
  entry.segmentCount = segments.length;
  return segments;
}

/**
 * Merges a record file over its roster entry. The record wins on every field
 * it defines; the roster only supplies identity (id, number, path) and the
 * routing the UI needs. Derived fields (normalized segments, sources,
 * availability, status) are computed here so no component ever sees raw
 * editor input.
 */
export function mergeEntry(rosterEntry, record, seriesId, meta) {
  const base = {
    id: rosterEntry.id,
    number: rosterEntry.number,
    path: rosterEntry.path,
    seriesId,
    kind: meta.kind,
    url: `${meta.basePath}/${rosterEntry.id}`,
  };
  const entry = { ...base, ...(record ?? {}) };
  entry.characters = Array.isArray(entry.characters) ? entry.characters : [];
  entry.gadgets = Array.isArray(entry.gadgets) ? entry.gadgets : [];
  entry.voiceActors = Array.isArray(entry.voiceActors) ? entry.voiceActors : [];
  entry.languages = Array.isArray(entry.languages) ? entry.languages : [];
  entry.alternateTitles = Array.isArray(entry.alternateTitles) ? entry.alternateTitles : [];
  entry.image = entry.image && typeof entry.image === 'object'
    ? entry.image
    : typeof entry.image === 'string' ? { url: entry.image, alt: null } : { url: null, alt: null };
  entry.screenshots = Array.isArray(entry.screenshots)
    ? entry.screenshots.filter((shot) => shot && typeof shot === 'object' && (shot.url || shot.data))
    : [];
  entry.segments = normalizeSegments(entry);
  entry.sources = normalizeSources(entry.sources);
  // Of an entry that is only a card so far, the build worked these two out.
  entry.availability = record?.card?.availability ?? availabilityFor(entry.sources);
  entry.status = record?.card?.status ?? computeStatus(entry);
  return entry;
}
