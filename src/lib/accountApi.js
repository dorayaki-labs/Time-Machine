// Everything the account settings page asks of the backend.

import { callFunction, supabase } from './backend.js';
import { fetchMyContributions } from './stats.js';

// The server's own sentence is enough here, without the general hints.
const call = async (body) => {
  try { return await callFunction('account', body); } catch (err) {
    if (err.status === 404) throw new Error('Account settings are not set up on the server yet.');
    throw new Error(err.message.replace(/ (Your account does not have permission for this action|The backend asked you to slow down\. Wait a moment and retry)\.$/, ''));
  }
};

/** `changes`: displayName (null = the Discord name), bio, and the show_* and notify_* switches. */
export const updateAccount = (changes) => call({ action: 'update', changes });
export const deleteAccount = () => call({ action: 'delete', confirm: 'delete' });

/** Everything the site keeps that its owner may read, as one object. */
export async function collectMyData(user, profile) {
  const own = (table) => supabase.from(table).select('*').eq('user_id', user.id).then(({ data, error }) => {
    if (error) throw new Error(error.message);
    return data ?? [];
  });
  const [contributions, notifications, settings] = await Promise.all([fetchMyContributions(), own('notifications'), own('user_settings')]);
  return {
    exportedAt: new Date().toISOString(),
    account: { id: user.id, email: user.email ?? null, ...profile },
    settings: settings[0]?.settings ?? {},
    contributions: contributions ?? [],
    notifications,
  };
}
