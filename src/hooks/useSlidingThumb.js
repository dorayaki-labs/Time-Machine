import { useLayoutEffect, useRef } from 'react';

/**
 * Slides a highlight behind the active tab of a bar; CSS does the animation.
 * Tabs may still be changing width when the choice changes, so the target is
 * measured on a hidden copy of the bar that is already in its final state.
 * Returns refs for the bar and for the highlight.
 */
export default function useSlidingThumb(activeSelector, key) {
  const barRef = useRef(null);
  const thumbRef = useRef(null);

  useLayoutEffect(() => {
    const bar = barRef.current;
    if (!bar) return undefined;
    const place = () => {
      const copy = bar.cloneNode(true);
      copy.classList.add('is-measuring');
      bar.after(copy);
      const tab = copy.querySelector(activeSelector);
      if (tab) {
        thumbRef.current.style.transform = `translateX(${tab.offsetLeft}px)`;
        thumbRef.current.style.width = `${tab.offsetWidth}px`;
      }
      copy.remove();
    };
    place();
    // Only slide from the second placement on, never in from the corner.
    const frame = requestAnimationFrame(() => thumbRef.current?.classList.add('is-ready'));
    window.addEventListener('resize', place);
    document.fonts?.ready.then(() => { if (bar.isConnected) place(); });
    return () => { cancelAnimationFrame(frame); window.removeEventListener('resize', place); };
  }, [activeSelector, key]);

  return { barRef, thumbRef };
}
