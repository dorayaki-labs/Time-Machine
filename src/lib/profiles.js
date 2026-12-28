// Public profile access (the public_profiles view, migration 0004) plus the
// per-username contribution history reused by the public profile page. Only
// deliberately public fields ever cross this module: username, display name,
// avatar, role, account creation date, and the public activity already
// exposed by the public_log view. Tokens, Discord ids, ban state and every
// other profile column stay in the database.

import { tidyTitles } from './stats.js';
import { supabase, backendConfigured } from './backend.js';

/**
 * Look up a public profile by username (case-insensitive: Discord usernames
 * are lowercase, but the route must survive any casing someone types).
 * Returns null when the backend is off or the profile is not public
 * (unknown username, never-contributed member, or banned account).
 */
export async function fetchPublicProfile(username) {
  if (!backendConfigured || !supabase || !username) return null;
  const wanted = String(username).trim().toLowerCase();
  if (!/^[a-z0-9._-]{1,32}$/.test(wanted)) return null; // not a username at all
  const { data, error } = await supabase
    .from('public_profiles')
    .select('*') // the view holds public columns only
    .ilike('username', wanted)
    .limit(2);
  if (error) throw new Error(error.message);
  // Exact (case-insensitive) match only, ilike allows wildcards we already
  // screened out, but an exact compare is the honest guard.
  const match = (data ?? []).find((row) => (row.username ?? '').toLowerCase() === wanted) ?? null;
  return match;
}

/**
 * What the activity calendar and "Filled X% of the catalogue" are made from,
 * for people who chose to show it. It says which details were filled in, never
 * what was typed (migration 0009). The same 500 newest as on one's own page.
 */
export async function fetchPublicActivity(profileId, { limit = 500 } = {}) {
  if (!backendConfigured || !supabase || !profileId) return [];
  const { data, error } = await supabase
    .from('profile_activity')
    .select('*')
    .eq('profile_id', profileId)
    .order('submitted_at', { ascending: false })
    .limit(limit);
  if (error) throw new Error(error.message);
  return data ?? [];
}

/**
 * One contributor's history, for people who chose to show it (Settings >
 * Account > Privacy). The database returns nothing for everyone else.
 * Statuses, entry ids and dates are already public in the activity feed;
 * payloads and review reasons never ride along.
 */
export async function fetchPublicContributions(profileId, { limit = 200 } = {}) {
  if (!backendConfigured || !supabase || !profileId) return [];
  const { data, error } = await supabase
    .from('profile_contributions')
    .select('*')
    .eq('profile_id', profileId)
    .order('submitted_at', { ascending: false })
    .limit(limit);
  if (error) throw new Error(error.message);
  return tidyTitles(data);
}
