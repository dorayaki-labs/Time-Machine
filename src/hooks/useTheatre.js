import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

const TIMING = { duration: 380, easing: 'cubic-bezier(0.4, 0, 0.15, 1)', fill: 'both' };
const VIDEO = 16 / 9;

export function motionOff() {
  const { motion, prefMotion } = document.documentElement.dataset;
  return motion === 'none' || prefMotion === 'off' || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** How the window-sized frame looks when its picture sits exactly on `slot`.
 *  Players centre a 16:9 picture in whatever room they get, so the black
 *  around it is clipped away and only the picture appears to grow. */
function onSlot(slot) {
  const width = window.innerWidth;
  const height = window.innerHeight;
  const pictureWidth = Math.min(width, height * VIDEO);
  const scale = slot.width / pictureWidth;
  const x = slot.left + slot.width / 2 - width / 2;
  const y = slot.top + slot.height / 2 - height / 2;
  const cutX = (width - pictureWidth) / 2;
  const cutY = Math.max(0, (height - slot.height / scale) / 2);
  return { transform: `translate(${x}px, ${y}px) scale(${scale})`, clipPath: `inset(${cutY}px ${cutX}px round ${12 / scale}px)` };
}
const FULL = { transform: 'none', clipPath: 'inset(0px 0px round 0px)' };

/**
 * Grows a player from its place in the page to the whole window and back. The
 * player element itself is never moved or rebuilt (that would reload an embed
 * and lose the reader's place in the episode); it only becomes fixed.
 */
export default function useTheatre() {
  const slotRef = useRef(null);
  const frameRef = useRef(null);
  const shadeRef = useRef(null);
  const exitRef = useRef(null);
  const [expanded, setExpanded] = useState(false);
  const closing = useRef(false);

  const open = useCallback(() => { if (slotRef.current) setExpanded(true); }, []);

  /** Out of fullscreen at once: its page is gone. */
  const drop = useCallback(() => { closing.current = false; setExpanded(false); }, []);

  const shrink = useCallback(() => {
    if (closing.current || !slotRef.current) return;
    closing.current = true;
    const done = () => { closing.current = false; setExpanded(false); };
    let slot = slotRef.current.getBoundingClientRect();
    // The window may have been turned meanwhile: bring the place back first.
    if (slot.bottom < 60 || slot.top > window.innerHeight - 60) {
      slotRef.current.scrollIntoView({ block: 'center', behavior: 'instant' });
      slot = slotRef.current.getBoundingClientRect();
    }
    exitRef.current?.classList.add('is-leaving');
    if (motionOff()) { done(); return; }
    shadeRef.current.animate([{ opacity: 1 }, { opacity: 0 }], TIMING);
    frameRef.current.animate([FULL, onSlot(slot)], TIMING).finished.then(done, () => {});
  }, []);

  useLayoutEffect(() => {
    if (!expanded) return undefined;
    const frame = frameRef.current;
    const shade = shadeRef.current;
    if (!motionOff()) {
      shade.animate([{ opacity: 0 }, { opacity: 1 }], TIMING);
      frame.animate([onSlot(slotRef.current.getBoundingClientRect()), FULL], TIMING);
    }
    // Hold the page still, without it getting wider as the scrollbar goes.
    const { body, documentElement } = document;
    const before = { overflow: body.style.overflow, paddingRight: body.style.paddingRight };
    const bar = window.innerWidth - documentElement.clientWidth;
    body.style.overflow = 'hidden';
    if (bar > 0) body.style.paddingRight = `${bar}px`;
    exitRef.current?.focus({ preventScroll: true });
    return () => {
      Object.assign(body.style, before);
      for (const el of [frame, shade]) el?.getAnimations().forEach((animation) => animation.cancel());
    };
  }, [expanded]);

  // Escape and the phone's back gesture leave the big player, not the episode.
  const steps = useRef(null);
  useEffect(() => {
    if (!expanded) return undefined;
    window.history.pushState(window.history.state, '');
    steps.current = window.history.length;
    const onBack = () => { steps.current = null; shrink(); };
    const onKey = (e) => { if (e.key === 'Escape') close(); };
    window.addEventListener('popstate', onBack);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('popstate', onBack);
      window.removeEventListener('keydown', onKey);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [expanded, shrink]);

  // Take our own history step back out. If the player added steps of its own,
  // going back would rewind the player, so then ours is simply left there.
  const close = useCallback(() => {
    if (steps.current !== null && window.history.length === steps.current) window.history.back();
    else shrink();
  }, [shrink]);

  return { slotRef, frameRef, shadeRef, exitRef, expanded, open, close, drop };
}
