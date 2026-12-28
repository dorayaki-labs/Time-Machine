// The account function: what people may change about themselves. No network.
import assert from 'node:assert/strict';
import { handleAccount } from '../supabase/functions/_shared/handlers/account.js';

const run = async (body, { profile = {}, taken = false, today = 0, token = 't' } = {}) => {
  const me = { id: 'me', role: 'member', banned: false, display_name: 'Old', username: 'old', bio: null, ...profile };
  const did = { saved: null, audits: [], removed: null };
  const res = await handleAccount(
    new Request('https://x.test/account', { method: 'POST', headers: token ? { Authorization: `Bearer ${token}` } : {}, body: JSON.stringify(body) }),
    {
      db: { profileById: async () => me, insertAudit: async (row) => did.audits.push(row) },
      authApi: { getUser: async () => ({ data: { user: { id: 'me', user_metadata: { full_name: 'discordname' } } } }) },
      env: { get: () => '' },
      store: { nameTaken: async () => taken, changesToday: async () => today, save: async (id, patch) => { did.saved = [id, patch]; return { ...me, ...patch }; }, remove: async (id) => { did.removed = id; } },
    },
  );
  return { status: res.status, body: await res.json(), ...did };
};
const update = (changes, options) => run({ action: 'update', changes }, options);

assert.equal((await run({ action: 'update' }, { token: '' })).status, 401);
let r = await update({ displayName: '  New   name ' });
assert.deepEqual(r.saved, ['me', { display_name: 'New name', display_name_custom: true }]);
assert.deepEqual(r.audits[0].changes, [{ field: 'display_name', before: 'Old', after: 'New name' }]);
r = await update({ displayName: null });
assert.deepEqual(r.saved[1], { display_name: 'discordname', display_name_custom: false });
for (const bad of ['', 'a', '...', 'x'.repeat(33), '\u200b\u200b\u200b', 5]) assert.equal((await update({ displayName: bad })).status, 400, String(bad));
assert.equal((await update({ displayName: 'Deleted\u200b Account' })).status, 409, 'reserved, even with invisible characters');
assert.equal((await update({ displayName: 'Someone' }, { taken: true })).status, 409);
assert.equal((await update({ displayName: 'Someone' }, { today: 10 })).status, 429);
assert.equal((await update({ bio: 'x'.repeat(201) })).status, 400);
assert.deepEqual((await update({ bio: '  ' })).saved[1], { bio: null });

r = await update({ show_contributions: true, role: 'owner', banned: false, id: 'other' }, { today: 10 });
assert.deepEqual(r.saved, ['me', { show_contributions: true }], 'only known settings, only for yourself');
assert.equal(r.audits.length, 0, 'privacy choices are not logged');
assert.deepEqual((await update({ show_activity: true })).saved[1], { show_activity: true });
assert.equal((await update({ show_contributions: 'yes' })).status, 400);
assert.equal((await update({ role: 'owner' })).status, 400);

assert.equal((await run({ action: 'delete' })).removed, null);
assert.equal((await run({ action: 'delete', confirm: 'delete' })).removed, 'me');
assert.equal((await run({ action: 'delete', confirm: 'delete' }, { profile: { role: 'owner' } })).status, 403);
r = await run({ action: 'delete', confirm: 'delete' }, { profile: { banned: true } });
assert.deepEqual([r.status, r.removed], [403, null]);
console.log('account: all checks passed');
