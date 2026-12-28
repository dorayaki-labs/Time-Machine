// Keeps a signed-in person's settings with their account (table
// user_settings), on top of the copy in this browser. Guests stay local.
// Shows nothing. If the table cannot be reached, the local copy carries on.

import { useEffect, useRef, useState } from 'react';
import { useAuth } from '@/hooks/useAuth.jsx';
import { useAppSettings } from '@/hooks/useAppSettings.jsx';
import { cleanSettings, packSettings } from '@/lib/appSettings.js';
import { supabase } from '@/lib/backend.js';

// Holds the account id while a change here has not reached the account yet.
const UNSAVED_KEY = 'tm.app.settings.unsaved';
const readUnsaved = () => { try { return localStorage.getItem(UNSAVED_KEY); } catch { return null; } };
const markUnsaved = (id) => { try { if (id) localStorage.setItem(UNSAVED_KEY, id); else localStorage.removeItem(UNSAVED_KEY); } catch { /* storage is off */ } };

export default function SettingsSync() {
  const userId = useAuth().user?.id ?? null;
  const { settings, replace } = useAppSettings();
  const latest = useRef(settings);
  latest.current = settings;
  const saved = useRef(null); // what the account holds, packed, as text
  const [loadedFor, setLoadedFor] = useState(null);

  // Signing in: the account's settings win, unless something was changed here
  // that the account has not received.
  useEffect(() => {
    setLoadedFor(null);
    saved.current = null;
    if (!supabase || !userId) return undefined;
    let active = true;
    const before = JSON.stringify(latest.current);
    supabase.from('user_settings').select('settings').eq('user_id', userId).maybeSingle()
      .then(({ data, error }) => {
        if (!active) return;
        if (error) { console.warn('[Time Machine] settings not loaded:', error.message); return; }
        if (data && readUnsaved() !== userId && JSON.stringify(latest.current) === before) {
          const theirs = cleanSettings(data.settings);
          saved.current = JSON.stringify(packSettings(theirs));
          // Guidelines read here before signing in stay read.
          replace({ ...theirs, guidelinesSeen: theirs.guidelinesSeen || latest.current.guidelinesSeen });
        }
        // No row yet counts as "all defaults", so nothing is stored for those.
        if (!data) saved.current = '{}';
        setLoadedFor(userId);
      });
    return () => { active = false; };
  }, [userId, replace]);

  // Every later change goes to the account, after a short pause so dragging
  // the top bar around does not send a request per step.
  useEffect(() => {
    if (!userId || loadedFor !== userId) return undefined;
    const packed = packSettings(settings);
    const text = JSON.stringify(packed);
    if (text === saved.current) return undefined;
    markUnsaved(userId);
    const timer = setTimeout(async () => {
      const { error } = await supabase.from('user_settings').upsert({ user_id: userId, settings: packed });
      if (error) { console.warn('[Time Machine] settings not saved:', error.message); return; }
      saved.current = text;
      if (JSON.stringify(packSettings(latest.current)) === text) markUnsaved(null);
    }, 600);
    return () => clearTimeout(timer);
  }, [settings, userId, loadedFor]);

  return null;
}
