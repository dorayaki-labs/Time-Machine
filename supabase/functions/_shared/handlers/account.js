// POST /functions/v1/account: what people may change about their own account.
//
//   { action: 'update', changes: { displayName?, bio?, show_*?, notify_*? } }
//       displayName: null goes back to the Discord name
//   { action: 'delete', confirm: 'delete' }
//
// The account is always the caller's own: no id is read from the request.

import { json, preflight, checkOrigin } from '../cors.js';
import { authenticate, readJson } from '../auth.js';

export const SWITCHES = [
  'show_contributions', 'show_activity', 'show_name_in_log', 'show_picture', 'show_join_date',
  'notify_accepted', 'notify_declined', 'notify_deleted',
];
const NAME_MIN = 2;
const NAME_MAX = 32;
const BIO_MAX = 200;
const TEXT_CHANGES_PER_DAY = 10;
const RESERVED = new Set(['deleted account', 'anonymous member']);
// Control characters, and invisible ones that make two names look the same.
const HIDDEN = /[\p{Cc}\p{Cf}\p{Co}\p{Cn}\u2028\u2029\u3164\uFFA0]/gu;

export const cleanText = (text) => text.replace(/\s+/g, ' ').replace(HIDDEN, '').trim();
const lengthOf = (text) => [...text].length;

export async function handleAccount(req, { db, authApi, env, store }) {
  const pre = preflight(req, env);
  if (pre) return pre;
  if (req.method !== 'POST') return json({ error: 'Use POST.' }, 405);
  const origin = checkOrigin(req, env);
  if (!origin.ok) return origin.response;

  const auth = await authenticate({ authApi, db }, req);
  if (auth.banned) return json({ error: 'A banned account cannot be changed here. Write to support@timemachine.website for questions about your data.' }, 403);
  if (auth.error) return json({ error: auth.error.message }, auth.error.code);
  const { profile, user } = auth;

  const { body, error } = await readJson(req, { maxBytes: 5000 });
  if (error) return json({ error }, 400);

  if (body?.action === 'delete') {
    if (body.confirm !== 'delete') return json({ error: 'Type "delete" to confirm.' }, 400);
    if (profile.role === 'owner') return json({ error: 'An owner account cannot be deleted here. Hand the archive over first.' }, 403);
    await store.remove(profile.id);
    return json({ ok: true });
  }
  if (body?.action !== 'update') return json({ error: 'Unknown action.' }, 400);

  const changes = body.changes && typeof body.changes === 'object' ? body.changes : {};
  const patch = {};
  for (const key of SWITCHES) {
    if (!(key in changes)) continue;
    if (typeof changes[key] !== 'boolean') return json({ error: `${key} must be on or off.` }, 400);
    patch[key] = changes[key];
  }

  if ('displayName' in changes) {
    if (changes.displayName === null) {
      const meta = user.user_metadata ?? {};
      patch.display_name = meta.full_name ?? meta.name ?? profile.username ?? 'Member';
      patch.display_name_custom = false;
    } else {
      const name = typeof changes.displayName === 'string' ? cleanText(changes.displayName) : '';
      if (lengthOf(name) < NAME_MIN || lengthOf(name) > NAME_MAX) return json({ error: `A display name has ${NAME_MIN} to ${NAME_MAX} characters.` }, 400);
      if (!/[\p{L}\p{N}]/u.test(name)) return json({ error: 'A display name needs at least one letter or number.' }, 400);
      if (RESERVED.has(name.toLowerCase()) || await store.nameTaken(name, profile.id)) return json({ error: 'That name is already in use. Pick another one.' }, 409);
      patch.display_name = name;
      patch.display_name_custom = true;
    }
  }
  if ('bio' in changes) {
    const bio = typeof changes.bio === 'string' ? cleanText(changes.bio) : '';
    if (lengthOf(bio) > BIO_MAX) return json({ error: `Your bio can have up to ${BIO_MAX} characters.` }, 400);
    patch.bio = bio || null;
  }
  if (!Object.keys(patch).length) return json({ error: 'Nothing to change.' }, 400);

  // Public text is recorded, so staff can see who called themselves what.
  // Privacy and notification switches are nobody else's business.
  const written = ['display_name', 'bio']
    .filter((key) => key in patch && patch[key] !== (profile[key] ?? null))
    .map((key) => ({ field: key, before: profile[key] ?? null, after: patch[key] }));
  if (written.length && await store.changesToday(profile.id) >= TEXT_CHANGES_PER_DAY) {
    return json({ error: 'You have changed your profile a lot today. Try again tomorrow.' }, 429);
  }

  const saved = await store.save(profile.id, patch);
  if (written.length) {
    await db.insertAudit({
      action: 'account.profile_changed', actor_id: profile.id, actor_display_name: profile.display_name,
      entity_type: 'account', entity_id: profile.username ?? null, changes: written,
    });
  }
  return json({ ok: true, profile: saved });
}
