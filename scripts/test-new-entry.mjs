// Suggesting entries that do not exist yet: it may only ever add. Uses the real
// archive files as the pretend repository; nothing is sent anywhere.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { findTwin, newEntityId } from '../supabase/functions/_shared/newEntry.js';
import { applyArchivePatch } from '../supabase/functions/_shared/patch.js';
import { handleArchiveEdit } from '../supabase/functions/_shared/handlers/archiveEdit.js';
import { handleReview } from '../supabase/functions/_shared/handlers/review.js';

const repo = new Map();
const github = {
  token: 't',
  getJsonFile: async (path) => {
    if (repo.has(path)) return { content: structuredClone(repo.get(path)), missing: false };
    try { return { content: JSON.parse(readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')), missing: false }; } catch { return { content: null, missing: true }; }
  },
  commit: async (files) => { files.forEach((f) => repo.set(f.path, JSON.parse(f.content))); return 'abc1234'; },
};
const queue = [];
let waiting = 0;
const db = new Proxy({
  profileById: async (id) => ({ id, role: id === 'checker' ? 'checker' : 'member', banned: false, display_name: id }),
  configAll: async () => ({}),
  staleOutbox: async () => [],
  pendingCount: async () => waiting,
  countSince: async () => 0,
  pendingForEntry: async (id) => queue.find((r) => r.entry_id === id && r.status === 'pending') ?? null,
  insertContribution: async (r) => { const saved = { ...r, id: `c${queue.length + 1}`, number: queue.length + 1 }; queue.push(saved); return saved; },
  contributionById: async (id) => queue.find((r) => r.id === id),
  updateContribution: async (id, patch) => { Object.assign(queue.find((r) => r.id === id), patch); return {}; },
}, { get: (t, k) => t[k] ?? (async () => ({})) });
const call = async (handler, who, body) => {
  const res = await handler(new Request('https://x.test/f', { method: 'POST', headers: { Authorization: 'Bearer t' }, body: JSON.stringify(body) }), {
    db, github, webhooks: {}, env: { get: () => undefined }, authApi: { getUser: async () => ({ data: { user: { id: who } } }) },
  });
  return { status: res.status, body: await res.json() };
};
const gadget = (en, more = {}) => ({ id: newEntityId('gadget', en), name: { en, ja: null }, aliases: [], description: 'x', image: { url: null, alt: null }, firstAppearance: { entryId: null, note: null }, howItWorks: null, ...more });
const suggest = (record, more = {}) => call(handleArchiveEdit, 'fan', { mode: 'create', entityType: 'gadget', entityId: record.id, record, ...more });

assert.equal(newEntityId('gadget', 'Dress-up Camera'), 'gadget-dress-up-camera');
assert.equal(newEntityId('character', "Gian's Mom"), 'char-gians-mom');
assert.equal(newEntityId('gadget', 'どこでもドア'), null);
assert.ok(newEntityId('gadget', 'a very '.repeat(20)).length <= 57);
const gadgets = (await github.getJsonFile('public/data/gadgets.json')).content;
assert.equal(findTwin(gadgets, { name: { en: 'ANYWHERE door!' } }).id, 'gadget-anywhere-door');
assert.equal(findTwin(gadgets, { name: { en: 'x', ja: 'どこでもドア' } }).id, 'gadget-anywhere-door');
assert.equal(findTwin(gadgets, { name: { en: 'Nothing Like It' } }), null);

// Nothing that exists can be suggested as new, by id, name or number.
assert.equal((await suggest(gadget('Anywhere Door'))).status, 409);
assert.equal((await suggest(gadget('Magic Door', { name: { en: 'Magic Door', ja: 'どこでもドア' } }))).status, 409);
assert.equal((await suggest({ ...gadget('Brand New'), id: 'gadget-something-else' })).status, 400);
const episode = (await github.getJsonFile('public/archive/anime-2005/episodes/0008.json')).content;
assert.equal((await suggest(episode, { entityType: 'episode' })).status, 422);
assert.equal(queue.length, 0);

// An edit still needs a note, and still cannot create.
assert.equal((await call(handleArchiveEdit, 'fan', { entityType: 'gadget', entityId: 'gadget-anywhere-door', record: gadgets[0] })).status, 400);
assert.equal((await call(handleArchiveEdit, 'fan', { entityType: 'gadget', entityId: 'gadget-brand-new', record: gadget('Brand New'), note: 'x' })).status, 422);

// Sent, waiting, and only once.
assert.equal((await suggest(gadget('Test Gadget'))).status, 200);
assert.deepEqual([queue[0].title, queue[0].proposed_patch.mode, queue[0].payload.baseRecord], ['New gadget: Test Gadget', 'create', null]);
assert.match((await suggest(gadget('Test Gadget'))).body.error, /waiting for review as #1/);
waiting = 25; assert.equal((await suggest(gadget('One Too Many'))).status, 429); waiting = 0;

// A member cannot accept; a checker can, and everything else stays as it was.
assert.equal((await call(handleReview, 'fan', { action: 'accept', contributionId: 'c1' })).status, 403);
assert.equal((await call(handleReview, 'checker', { action: 'accept', contributionId: 'c1' })).status, 200);
const after = repo.get('public/data/gadgets.json');
assert.deepEqual(after.slice(0, -1), gadgets.map(({ references, ...g }) => g));
assert.equal(after.at(-1).id, 'gadget-test-gadget');
assert.equal((await suggest(gadget('Test Gadget'))).status, 409);

// Accepting again after a half-finished try finds the same record and finishes.
queue[0].status = 'pending';
assert.equal((await call(handleReview, 'checker', { action: 'accept', contributionId: 'c1' })).status, 200);
assert.equal(repo.get('public/data/gadgets.json').length, gadgets.length + 1);
const other = await applyArchivePatch(github, { entityType: 'gadget', entityId: 'gadget-test-gadget', mode: 'create', record: gadget('Test Gadget', { description: 'other' }) });
assert.ok(other.error && !other.noChange, 'a different record under the same id is refused');

// A new episode gets its file and its place in the index.
const id = 'anime-2005-9001';
const fresh = { ...structuredClone(episode), id, number: 9001, segments: episode.segments.map((s, i) => ({ ...s, id: `${id}-0${i + 1}` })) };
assert.equal((await suggest(fresh, { entityType: 'episode' })).status, 200);
assert.equal((await call(handleReview, 'checker', { action: 'accept', contributionId: 'c2' })).status, 200);
assert.ok(repo.get('public/archive/anime-2005/index.json').entries.some((e) => e.id === id));
console.log('New entry tests passed.');
