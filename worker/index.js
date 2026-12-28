// Fills in the link preview for apps that open a page without running it.
// Cloudflare sends real files and people's browsers straight to the built
// site; only other requests for a page (Discord and friends) arrive here.
import { embedFor, withEmbed } from './embeds.js';

// Archive edits do not redeploy the site, so read them where the site does.
const ARCHIVE = 'https://raw.githubusercontent.com/dorayaki-labs/time-machine/main/public/';

export default {
  async fetch(request, env) {
    const response = await env.ASSETS.fetch(request);
    const isPage = request.method === 'GET' && response.ok && (response.headers.get('content-type') ?? '').includes('text/html');
    if (!isPage) return response;

    const url = new URL(request.url);
    const load = async (path) => {
      try {
        const live = await fetch(ARCHIVE + path, { cf: { cacheTtl: 300, cacheEverything: true }, signal: AbortSignal.timeout(2500) });
        if (live.ok) return await live.json();
      } catch { /* the copy that came with the site */ }
      const copy = await env.ASSETS.fetch(new URL(`/${path}`, url.origin));
      return copy.ok && (copy.headers.get('content-type') ?? '').includes('json') ? copy.json() : null;
    };

    const plain = response.clone();
    try {
      const embed = await embedFor(decodeURIComponent(url.pathname), load);
      if (!embed) return plain;
      const headers = new Headers(response.headers);
      for (const name of ['etag', 'content-length', 'last-modified']) headers.delete(name);
      headers.set('cache-control', 'public, max-age=300');
      return new Response(withEmbed(await response.text(), embed, url), { status: 200, headers });
    } catch (error) {
      console.error('Link preview failed:', error);
      return plain;
    }
  },
};
