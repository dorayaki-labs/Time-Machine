import { useCallback, useEffect, useRef } from 'react';
import { dropDraft, keepDraft } from '@/lib/drafts.js';

const WAIT = 400;

/**
 * Keeps `draft` in this browser shortly after every change. `undefined` means
 * still loading, `null` means there is nothing worth keeping (any more).
 * Returns a function that forgets the draft for good.
 */
export default function useAutosave(key, draft) {
  const waiting = useRef(null);
  const finished = useRef(false);

  const flush = useCallback(() => {
    const save = waiting.current;
    waiting.current = null;
    if (save && !finished.current) save();
  }, []);

  useEffect(() => {
    if (draft === undefined || finished.current) return undefined;
    waiting.current = () => (draft ? keepDraft(key, draft) : dropDraft(key));
    const timer = setTimeout(flush, WAIT);
    return () => clearTimeout(timer);
  }, [key, draft, flush]);

  // Closing the window or the tab must not lose the last words typed.
  useEffect(() => {
    window.addEventListener('pagehide', flush);
    return () => { window.removeEventListener('pagehide', flush); flush(); };
  }, [flush]);

  return useCallback(() => { finished.current = true; waiting.current = null; dropDraft(key); }, [key]);
}
