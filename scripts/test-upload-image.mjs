// The upload-image function: who may upload, what counts as a picture, and
// what is sent to the image host. No network is used.
import assert from 'node:assert/strict';
import { handleUploadImage } from '../supabase/functions/_shared/handlers/uploadImage.js';

const PNG = 'iVBORw0KGgoAAAANSUhEUg==';
const sent = [];
const run = (role, body, { key = 'k', reply = { ok: true, url: 'https://i.ibb.co/x/a.webp' }, banned = false, token = 't' } = {}) => handleUploadImage(
  new Request('https://x.test/upload-image', { method: 'POST', headers: token ? { Authorization: `Bearer ${token}` } : {}, body: JSON.stringify(body) }),
  {
    db: { profileById: async () => ({ id: 'u', role, banned }) },
    authApi: { getUser: async () => ({ data: { user: { id: 'u' } } }) },
    env: { get: (k) => (k === 'IMGBB_API_KEY' ? key : undefined) },
    send: async (url) => { sent.push(url); return { ok: reply.ok, json: async () => ({ data: { url: reply.url } }) }; },
  },
);

assert.equal((await run('member', { image: PNG })).status, 403);
assert.equal((await run('admin', { image: PNG }, { banned: true })).status, 403);
assert.equal((await run('admin', { image: PNG }, { token: null })).status, 401);
assert.equal((await run('checker', { image: 'PGh0bWw+' })).status, 400);
assert.equal((await run('checker', { image: 'https://example.com/a.png' })).status, 400);
assert.equal((await run('checker', { image: PNG }, { key: '' })).status, 503);
assert.equal(sent.length, 0, 'nothing reaches the host unless everything is in order');
const ok = await run('checker', { image: PNG });
assert.equal(ok.status, 200);
assert.equal((await ok.json()).url, 'https://i.ibb.co/x/a.webp');
assert.equal((await run('admin', { image: PNG }, { reply: { ok: false } })).status, 502);
console.log('upload-image: all checks passed');
