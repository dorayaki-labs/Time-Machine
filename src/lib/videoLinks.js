// Understands a pasted video link: what kind of source it is, and which address
// can really be shown inside another website. A normal YouTube page, for
// example, refuses to be embedded; only its /embed/ address works.
import { coerceUrl } from './sources.js';

const MEDIA = /\.(mp4|m4v|webm|ogv|ogg|m3u8|mpd)$/i;
const ID = '([\\w-]+)';

/** Seconds from "90", "90s" or "1h2m3s". */
function seconds(value) {
  if (!value) return 0;
  if (/^\d+s?$/.test(value)) return parseInt(value, 10);
  const [, h = 0, m = 0, s = 0] = value.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/) ?? [];
  return Number(h) * 3600 + Number(m) * 60 + Number(s);
}

// Each site: which hosts, and how its page address becomes its player address.
const SITES = [
  {
    name: 'YouTube', hosts: /(^|\.)(youtube\.com|youtube-nocookie\.com|youtu\.be)$/,
    player: (url) => {
      const id = url.hostname.endsWith('youtu.be') ? url.pathname.slice(1).split('/')[0]
        : url.searchParams.get('v') ?? url.pathname.match(new RegExp(`^/(?:embed|shorts|live|v)/${ID}`))?.[1];
      if (!/^[\w-]{11}$/.test(id ?? '')) return null;
      const start = seconds(url.searchParams.get('t') ?? url.searchParams.get('start'));
      return `https://www.youtube-nocookie.com/embed/${id}${start ? `?start=${start}` : ''}`;
    },
  },
  {
    name: 'Vimeo', hosts: /(^|\.)vimeo\.com$/,
    player: (url) => {
      const [, id, hash] = url.pathname.match(/\/(\d+)(?:\/(\w+))?/) ?? [];
      const secret = hash ?? url.searchParams.get('h');
      return id ? `https://player.vimeo.com/video/${id}${secret ? `?h=${secret}` : ''}` : null;
    },
  },
  {
    name: 'Dailymotion', hosts: /(^|\.)(dailymotion\.com|dai\.ly)$/,
    player: (url) => {
      const id = url.searchParams.get('video') ?? url.pathname.match(url.hostname.endsWith('dai.ly') ? /^\/(\w+)/ : /\/video\/(\w+)/)?.[1];
      return id ? `https://geo.dailymotion.com/player.html?video=${id}` : null;
    },
  },
  {
    name: 'Google Drive', hosts: /^drive\.google\.com$/,
    player: (url) => {
      const id = url.pathname.match(new RegExp(`/file/d/${ID}`))?.[1] ?? url.searchParams.get('id');
      return id ? `https://drive.google.com/file/d/${id}/preview` : null;
    },
  },
  {
    name: 'Internet Archive', hosts: /(^|\.)archive\.org$/,
    player: (url) => {
      const id = url.pathname.match(/^\/(?:details|embed)\/([^/]+)/)?.[1];
      return id ? `https://archive.org/embed/${id}` : null;
    },
  },
  {
    name: 'Bilibili', hosts: /(^|\.)bilibili\.com$/,
    player: (url) => {
      const id = url.pathname.match(/\/video\/(BV\w+)/)?.[1] ?? url.searchParams.get('bvid');
      return id ? `https://player.bilibili.com/player.html?bvid=${id}` : null;
    },
  },
];

/**
 * Reads what someone pasted. Null when it is not a link (yet), otherwise
 * { type, data, site, changed, sure }: `site` is a known name or null, and
 * `sure` is false when the website may refuse to be shown inside ours.
 */
export function readVideoLink(input) {
  const typed = String(input ?? '').trim();
  if (!typed) return null;
  if (typed.startsWith('<')) {
    const src = typed.match(/<iframe[^>]*\ssrc\s*=\s*["']([^"']+)["']/i)?.[1];
    if (!src) return null;
    // The provider's own code already plays, so it is kept as it is.
    return { type: 'embed', data: typed, site: readVideoLink(src)?.site ?? null, changed: false, sure: true };
  }
  let url;
  try { url = new URL(coerceUrl(typed).replace(/^\/\//, 'https://')); } catch { return null; }
  if (!/^https?:$/.test(url.protocol) || !url.hostname.includes('.')) return null;
  if (MEDIA.test(url.pathname)) return { type: 'direct', data: url.href, site: null, changed: false, sure: true };
  const site = SITES.find(({ hosts }) => hosts.test(url.hostname));
  const player = site?.player(url) ?? null;
  if (player) return { type: 'embed', data: player, site: site.name, changed: player !== typed, sure: true };
  return { type: 'embed', data: url.href, site: site?.name ?? null, changed: false, sure: false };
}
