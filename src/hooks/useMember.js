import { useCallback } from 'react';
import { useAuth } from './useAuth.jsx';
import { recordWatch } from '@/lib/recentWatches.js';

/** Who is signed in, as { id, name, avatar }, or null for guests. */
export function useMember() {
  const { user, profile } = useAuth();
  if (!user) return null;
  return {
    id: user.id,
    name: profile?.display_name || user.user_metadata?.full_name || 'there',
    avatar: profile?.avatar_url ?? null,
  };
}

/** Returns a function that remembers an entry once one of its sources is opened.
 *  Does nothing for guests. */
export function useRecordWatch() {
  const id = useMember()?.id ?? null;
  return useCallback((entryId) => { if (id && entryId) recordWatch(id, entryId); }, [id]);
}
