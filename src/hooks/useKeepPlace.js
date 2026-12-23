import { useCallback, useLayoutEffect, useRef } from 'react';

/**
 * Keeps the reader in the same section when the content of a page is swapped.
 * Call the returned function right before the swap: it notes which section is
 * being read and where it sits, and once `key` has changed the page is moved so
 * that section is in the same spot, however long the new texts are.
 */
export default function useKeepPlace(selector, key) {
  const place = useRef(null);
  useLayoutEffect(() => {
    if (!place.current) return undefined;
    const { id, top } = place.current;
    place.current = null;
    const section = document.getElementById(id);
    if (section) window.scrollBy({ top: section.getBoundingClientRect().top - top, behavior: 'instant' });
    // Hand scrolling back to the browser once the new content has settled.
    const timer = setTimeout(() => { document.documentElement.style.overflowAnchor = ''; }, 200);
    return () => clearTimeout(timer);
  }, [key]);

  return useCallback(() => {
    // The section being read: the first one whose heading shows in the upper
    // part of the window, or else the one whose text fills it. Taking the first
    // matters when texts are short and several headings are in view.
    const header = 70;
    const sections = [...document.querySelectorAll(selector)].filter((el) => el.id);
    const top = (el) => el.getBoundingClientRect().top;
    const section = sections.find((el) => top(el) >= header && top(el) <= window.innerHeight * 0.45)
      ?? sections.filter((el) => top(el) < header).at(-1);
    // Browsers also correct the scroll when content above changes size. Both
    // corrections together would overshoot, so theirs is paused for the swap.
    document.documentElement.style.overflowAnchor = section ? 'none' : '';
    place.current = section ? { id: section.id, top: section.getBoundingClientRect().top } : null;
  }, [selector]);
}
