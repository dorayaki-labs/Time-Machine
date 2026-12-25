// POST /functions/v1/upload-image: { image: base64 } -> { url }
//
// Checkers and above only. The image host's key stays in the IMGBB_API_KEY
// function secret, so it never reaches the browser. To move to another host,
// only sendToHost() changes.

import { json, preflight, checkOrigin } from '../cors.js';
import { authenticate, readJson } from '../auth.js';
import { isStaff } from '../rbac.js';

const MAX_CHARS = 4_000_000; // about 3 MB of picture

/** The first bytes say what a file really is, whatever it claims to be. */
export function isPicture(base64) {
  return /^(\/9j\/|iVBORw0KGgo|UklGR|R0lGOD)/.test(base64) && /^[A-Za-z0-9+/]+={0,2}$/.test(base64);
}

async function sendToHost(base64, key, send) {
  const form = new FormData();
  form.append('image', base64);
  const res = await send(`https://api.imgbb.com/1/upload?key=${encodeURIComponent(key)}`, { method: 'POST', body: form });
  const body = await res.json().catch(() => null);
  const url = body?.data?.url;
  return res.ok && typeof url === 'string' && url.startsWith('https://') ? url : null;
}

export async function handleUploadImage(req, { db, authApi, env, send = fetch }) {
  const pre = preflight(req, env);
  if (pre) return pre;
  if (req.method !== 'POST') return json({ error: 'Use POST.' }, 405);
  const origin = checkOrigin(req, env);
  if (!origin.ok) return origin.response;

  const auth = await authenticate({ authApi, db }, req);
  if (auth.error) return json({ error: auth.error.message }, auth.error.code);
  if (!isStaff(auth.profile.role)) return json({ error: 'Only checkers and admins can upload pictures.' }, 403);

  const { body, error } = await readJson(req, { maxBytes: MAX_CHARS + 100 });
  if (error) return json({ error }, 400);
  const image = body?.image;
  if (typeof image !== 'string' || !isPicture(image)) return json({ error: 'That is not a PNG, JPEG, WebP or GIF picture.' }, 400);

  const key = env.get('IMGBB_API_KEY');
  if (!key) return json({ error: 'Uploads are not set up yet: the IMGBB_API_KEY secret is missing.' }, 503);

  const url = await sendToHost(image, key, send).catch(() => null);
  return url ? json({ url }) : json({ error: 'The image host did not accept the picture. Try again.' }, 502);
}
