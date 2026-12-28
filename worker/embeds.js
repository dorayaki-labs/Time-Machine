// What a link to Time Machine looks like when it is shared (Discord, X,
// WhatsApp …). Each page answers with { title, lines, image, large, color }.
// Never a synopsis or a description: only facts, and a bit of fun.
import { normalizeSources } from '../src/lib/sources.js';

export const SITE_NAME = 'Time Machine';
const BLUE = '#0a6cf5';
const BANNER = '/assets/embed.jpg';
const GAP = '\n'; // an empty line; empty strings in `lines` are facts we do not have

const SERIES = {
  'anime-1979': { label: 'Anime (1979)', dir: 'archive/anime-1979', icon: '📺', color: '#f2b705' },
  'anime-2005': { label: 'Anime (2005)', dir: 'archive/anime-2005', icon: '📺', color: BLUE },
  'anime-1973': { label: 'Anime (1973)', dir: 'archive/historical/anime-1973', icon: '🎞️', color: '#b08a5a' },
  movies: { label: 'Doraemon movies', dir: 'archive/movies', icon: '🎬', color: '#e0342f' },
};
const PRESERVATION = { extant: 'Survives', partial: 'Partially survives', lost: 'Lost' };

const FUN = {
  watch: ['Grab a dorayaki and press play! 🥞', 'The desk drawer is open. Hop in! 🕳️', 'Next stop: this episode. Hold on tight! ⏰', 'Homework can wait. Just ask Nobita. 📚'],
  missing: ['Not even the Time Machine has found a video yet. Got one? 🔎', 'This one is still lost in time. Can you help find it? 🕳️'],
  gadget: ['Straight out of the 4D pocket! ✨', 'Please do not let Nobita borrow this one. 😅', 'Batteries not included. Consequences guaranteed. ⚡'],
  character: ['Say hi! 👋', 'Meet them in the archive! 🔔'],
};
/** Always the same line for the same page, so a link does not keep changing. */
const pick = (list, id) => list[[...id].reduce((sum, c) => sum + c.charCodeAt(0), 0) % list.length];

const text = (v) => (typeof v === 'string' ? v.trim() : '');
const nameOf = (t) => text(t) || text(t?.en) || text(t?.ja);
const list = (v) => (Array.isArray(v) ? v : []);
const count = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const short = (s, max) => (s.length > max ? `${s.slice(0, max - 1).trimEnd()}…` : s);
const join = (parts) => parts.filter(Boolean).join(' · ');

function language(value) {
  const v = text(value);
  if (!/^[a-z]{2,3}$/.test(v)) return v;
  try { return new Intl.DisplayNames(['en'], { type: 'language' }).of(v); } catch { return v; }
}

function released(release) {
  const [, y, m, d] = /^(\d{4})(?:-(\d{2}))?(?:-(\d{2}))?$/.exec(text(release?.date)) ?? [];
  if (!y) return '';
  const precision = release.precision ?? (d ? 'day' : m ? 'month' : 'year');
  const show = { year: 'numeric' };
  if (m && precision !== 'year') show.month = 'long';
  if (d && precision === 'day') show.day = 'numeric';
  return new Intl.DateTimeFormat('en-GB', { ...show, timeZone: 'UTC' }).format(new Date(Date.UTC(y, (m ?? 1) - 1, d ?? 1)));
}

function watching(record) {
  const sources = normalizeSources(record.sources);
  if (!sources.length) return '🔎 No viewing sources yet';
  const spoken = [...new Set(sources.map((s) => language(s.language)).filter(Boolean))].slice(0, 3);
  const subs = [...new Set(sources.flatMap((s) => s.subtitles.languages.map(language)))].filter(Boolean).slice(0, 3);
  const extra = join([spoken.join(', '), subs.length ? `${subs.join(', ')} subs` : sources.some((s) => s.subtitles.has) ? 'subtitles' : '']);
  return `▶️ ${count(sources.length, 'viewing source')}${extra ? ` (${extra})` : ''}`;
}

const imageOf = (v) => text(v) || text(v?.url);

function entryEmbed(id, seriesId, record) {
  const meta = SERIES[seriesId];
  const movie = seriesId === 'movies';
  const segments = list(record.segments);
  const stories = segments.length ? segments : [record];
  const names = segments.map((s) => nameOf(s?.title)).filter(Boolean);
  // The same choice as displayTitle() in src/lib/catalog.js.
  const name = movie ? nameOf(record.title)
    : segments.length > 1 ? nameOf(record.title) || names[0]
      : names[0] || nameOf(record.title);
  const number = record.number ?? Number(id.split('-').pop());
  const label = `${movie ? 'Movie' : 'Episode'} ${number}`;
  const minutes = Number(record.durationMinutes) || stories.reduce((sum, s) => sum + (Number(s?.durationMinutes) || 0), 0);
  const across = (key) => new Set([...list(record[key]), ...stories.flatMap((s) => list(s?.[key]))]).size;
  const characters = across('characters');
  const gadgets = across('gadgets');
  const director = nameOf(record.director);
  const japanese = text((movie ? record.title : segments.length > 1 ? null : stories[0]?.title)?.ja);
  const date = released(record.release);
  const found = normalizeSources(record.sources).length > 0;

  return {
    title: `${meta.icon} ${!name || name === label ? label : `${label}: ${name}`}`,
    lines: [
      japanese && japanese !== name ? `🇯🇵 ${japanese}` : '',
      `🗓️ ${join([meta.label, date || 'Date unknown', minutes ? `${minutes} min` : ''])}`,
      watching(record),
      names.length > 1 ? `🎬 ${names.length} stories: ${short(names.join(' • '), 150)}` : '',
      characters || gadgets ? `👥 ${join([characters && count(characters, 'character'), gadgets && count(gadgets, 'gadget')])}` : '',
      director ? `🎥 Directed by ${director}` : '',
      seriesId === 'anime-1973' && record.preservation ? `📼 ${PRESERVATION[record.preservation] ?? record.preservation}` : '',
      GAP,
      pick(found ? FUN.watch : FUN.missing, id).replace('this episode', movie ? 'this movie' : 'this episode'),
    ],
    image: stories.map((s) => imageOf(s?.image)).find(Boolean) || imageOf(record.image)
      || stories.flatMap((s) => list(s?.screenshots)).map(imageOf).find(Boolean),
    large: !movie, // posters are tall: beside the text they stay whole
    color: meta.color,
  };
}

function thingEmbed(kind, item, categories) {
  const gadget = kind === 'gadgets';
  const aliases = [...new Set(list(item.aliases).map(text))].filter((a) => a && a !== nameOf(item.name)).slice(0, 4);
  const category = list(categories?.characterCategories).find((c) => c.id === item.category)?.label;
  return {
    title: `${gadget ? '🔧' : '🔔'} ${nameOf(item.name)}`,
    lines: [
      text(item.name?.en) && text(item.name?.ja) ? `🇯🇵 ${text(item.name.ja)}` : '',
      gadget ? '🎒 Secret gadget' : `👥 ${category?.replace(/s$/, '') ?? 'Character'}`,
      aliases.length ? `🏷️ Also known as ${short(aliases.join(', '), 120)}` : '',
      GAP,
      pick(gadget ? FUN.gadget : FUN.character, item.id),
    ],
    image: imageOf(item.image),
    large: false,
    color: gadget ? '#f2b705' : BLUE,
  };
}

const page = (title, ...lines) => ({ title, lines });

const PAGES = {
  '/': page('🔔 Time Machine: the Doraemon archive', '📺 Episodes, 🎬 movies, 👥 characters and 🔧 gadgets, all in one drawer.', 'Free, and built by fans.', GAP, 'Hop in, where are we going first? ⏰'),
  '/manga': page('📖 Doraemon manga', 'Where it all began, back in 1969.'),
  '/stats': page('📊 Archive statistics', 'How much of Doraemon have we saved so far?'),
  '/log': page('📝 Contribution log', 'Every change to the archive, and who made it.'),
  '/contribute': page('✏️ Help build the archive', 'Know an episode we are missing? Spotted a mistake?', 'Add it and get your name on it! 🥞'),
  '/customize': page('🎨 Make Time Machine yours', 'Themes, colours, glass and more.'),
  '/about': page('💙 About Time Machine', 'Who we are, and why we keep the stories in time.'),
  '/credits': page('🙌 Credits', 'The people behind the archive.'),
  '/privacy': page('🔒 Privacy', 'What we store, and what we do not.'),
  '/search': page('🔎 Search the archive', 'Episodes, movies, characters and gadgets.'),
};
export const HOME = PAGES['/'];

const LISTS = {
  '/anime/1979': ['anime-1979', '📺 Doraemon (1979)', 'episode', 'The classic that a whole generation grew up with.'],
  '/anime/2005': ['anime-2005', '📺 Doraemon (2005)', 'episode', 'Still on TV today, and Nobita still hasn’t done his homework. 📚'],
  '/historical/1973': ['anime-1973', '🎞️ Doraemon (1973)', 'episode', 'The nearly forgotten first series.'],
  '/anime/1973': ['anime-1973', '🎞️ Doraemon (1973)', 'episode', 'The nearly forgotten first series.'],
  '/movies': ['movies', '🎬 Doraemon movies', 'movie', 'Got snacks? These ones are long. 🍿'],
};

/** The preview for a path, or null for the ordinary one. `load` reads an archive file. */
export async function embedFor(pathname, load) {
  const path = pathname.replace(/\/+$/, '') || '/';
  if (PAGES[path]) return PAGES[path];

  if (LISTS[path]) {
    const [seriesId, title, noun, fun] = LISTS[path];
    const index = await load(`${SERIES[seriesId].dir}/index.json`);
    return { ...page(title, `🗂️ ${count(list(index?.entries).length, noun)} in the archive`, fun), color: SERIES[seriesId].color };
  }

  const thing = /^\/(characters|gadgets)(?:\/([\w-]+))?$/.exec(path);
  if (thing) {
    const [, kind, id] = thing;
    const items = list(await load(`data/${kind}.json`));
    if (!id) {
      return kind === 'gadgets'
        ? page('🔧 Secret gadgets', `🎒 ${count(items.length, 'gadget')} out of the 4D pocket`, 'Which one would you borrow?')
        : page('👥 Doraemon characters', `🔔 ${count(items.length, 'character')} in the archive`, 'From Nobita to the neighbours.');
    }
    const item = items.find((x) => x.id === id);
    return item ? thingEmbed(kind, item, kind === 'characters' ? await load('data/categories.json') : null) : null;
  }

  const entry = /^\/(?:(?:anime|historical)\/(1973|1979|2005)\/(anime-\1-(\d{4}))|movies\/(movie-(\d{4})))$/.exec(path);
  if (entry) {
    const [, year, episodeId, episodeNo, movieId, movieNo] = entry;
    const seriesId = year ? `anime-${year}` : 'movies';
    const record = await load(`${SERIES[seriesId].dir}/${year ? `episodes/${episodeNo}` : movieNo}.json`);
    return record ? entryEmbed(episodeId ?? movieId, seriesId, record) : null;
  }

  const person = /^\/account\/([\w.-]{1,32})$/.exec(path);
  if (person) return page(`🧑‍🚀 ${person[1]} on Time Machine`, 'See what they added to the archive.');
  return null;
}

const escape = (s) => String(s).replace(/[&<>"\n]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', '\n': '&#10;' })[c]);

/** The <head> tags for a preview. */
export function embedTags(embed, url) {
  const lines = embed.lines.filter(Boolean).map((line) => (line === GAP ? '' : line)).join('\n');
  let image = new URL(BANNER, url.origin);
  let own = false;
  try {
    const found = embed.image ? new URL(embed.image, url.origin) : null;
    if (found && /^https?:$/.test(found.protocol)) { image = found; own = true; }
  } catch { /* an unusable address: the banner */ }
  const large = own ? Boolean(embed.large) : true;
  const tag = (attr, key, value) => `<meta ${attr}="${key}" content="${escape(value)}" />`;
  return [
    `<title>${escape(embed.title)}</title>`,
    tag('name', 'description', lines),
    tag('property', 'og:site_name', SITE_NAME),
    tag('property', 'og:type', 'website'),
    tag('property', 'og:title', embed.title),
    tag('property', 'og:description', lines),
    tag('property', 'og:url', `${url.origin}${url.pathname}`),
    tag('property', 'og:image', image.href),
    tag('name', 'twitter:card', large ? 'summary_large_image' : 'summary'),
    tag('name', 'twitter:title', embed.title),
    tag('name', 'twitter:description', lines),
    tag('name', 'twitter:image', image.href),
    tag('name', 'theme-color', embed.color ?? BLUE),
  ].join('\n    ');
}

/** Swaps the block between the embed markers in index.html. */
export const withEmbed = (html, embed, url) => html.replace(/<!-- embed -->[\s\S]*?<!-- \/embed -->/, () => embedTags(embed, url));
