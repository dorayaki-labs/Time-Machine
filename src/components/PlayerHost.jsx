// The one player of the site. On the page it belongs to it lies exactly over
// its slot and scrolls along; on every other page it becomes a small one in
// the top left corner. The element is only ever placed differently, never
// moved or rebuilt: that would reload an embed and restart the video.
import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import Icon from './Icon.jsx';
import { handlerFor } from '@/handlers/index.js';
import useTheatre, { motionOff } from '@/hooks/useTheatre.js';
import useMiniSize from '@/hooks/useMiniSize.js';
import { setExpand, setFrame, stop, takeSeen, usePlayer } from '@/lib/player.js';
import '@/styles/player.css';

const GLIDE = { duration: 460, easing: 'cubic-bezier(0.3, 0.1, 0.1, 1)' };
const SETTLE_MS = 1500;

/** Where a slot is on the page. From offsets, so the page's own entrance
 *  animation does not count. */
function placeOf(slot, root) {
  let left = 0;
  let top = 0;
  for (let el = slot; el && el !== root; el = el.offsetParent) {
    left += el.offsetLeft + (el === slot ? 0 : el.clientLeft);
    top += el.offsetTop + (el === slot ? 0 : el.clientTop);
  }
  return { left, top, width: slot.offsetWidth, height: slot.offsetHeight };
}

export default function PlayerHost() {
  const { playing, slot } = usePlayer();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { slotRef, frameRef, shadeRef, exitRef, expanded, open, close, drop } = useTheatre();
  const size = useMiniSize(frameRef);
  const last = useRef({ id: null, mode: null });
  const glide = useRef(null);
  const returning = useRef(false);
  const settleUntil = useRef(0);

  const place = useCallback(() => {
    const frame = frameRef.current;
    if (!frame) return;
    const spot = slot && !expanded ? placeOf(slot, document.getElementById('root')) : null;
    for (const side of ['left', 'top', 'width', 'height']) frame.style[side] = spot ? `${spot[side]}px` : '';
  }, [slot, expanded, frameRef]);

  // Docked, small, or (before its slot is there for the first time) unseen.
  useLayoutEffect(() => {
    slotRef.current = slot;
    const frame = frameRef.current;
    setFrame(frame);
    if (!playing || !frame) { last.current = { id: null, mode: null }; return; }
    const before = last.current.id === playing.id ? last.current.mode : null;
    const mode = slot ? 'docked' : before && 'mini';
    last.current = { id: playing.id, mode };
    frame.style.visibility = mode ? '' : 'hidden';
    if (!slot && expanded) { drop(); return; }
    place();
    if (!mode || mode === before) return;
    const from = takeSeen();
    if (mode === 'docked' && before === null) { if (playing.expand) open(); return; }
    if (mode === 'docked' && returning.current) {
      returning.current = false;
      settleUntil.current = performance.now() + SETTLE_MS;
      slot.scrollIntoView({ block: 'center', behavior: 'instant' });
    }
    glide.current?.cancel();
    if (!from?.width || motionOff()) return;
    const to = frame.getBoundingClientRect();
    glide.current = frame.animate([
      { transformOrigin: '0 0', transform: `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${from.width / to.width})` },
      { transformOrigin: '0 0', transform: 'none' },
    ], GLIDE);
  }, [playing, slot, expanded, place, open, drop, slotRef, frameRef]);

  // Things above the slot load, open and close: follow it. Right after coming
  // back it is also kept in the middle, until the reader scrolls.
  useEffect(() => {
    if (!slot) return undefined;
    const follow = () => {
      place();
      if (performance.now() < settleUntil.current) slot.scrollIntoView({ block: 'center', behavior: 'instant' });
    };
    const letGo = () => { settleUntil.current = 0; };
    const observer = new ResizeObserver(follow);
    for (const el of [slot, document.getElementById('main'), document.getElementById('root')]) if (el) observer.observe(el);
    window.addEventListener('resize', follow);
    for (const name of ['wheel', 'touchstart', 'pointerdown', 'keydown']) window.addEventListener(name, letGo, { passive: true });
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', follow);
      for (const name of ['wheel', 'touchstart', 'pointerdown', 'keydown']) window.removeEventListener(name, letGo);
    };
  }, [slot, place]);

  useEffect(() => { setExpand(open); return () => setExpand(null); }, [open]);

  // The fullscreen player page plays by itself: not two at once.
  useEffect(() => { if (pathname.startsWith('/play')) stop(); }, [pathname]);

  if (!playing) return null;
  const { Player } = handlerFor(playing.source);
  const goBack = () => {
    returning.current = true;
    navigate(playing.back, { state: { preserveScroll: true } });
  };

  return (
    <div key={playing.id} className={`theatre${expanded ? ' is-expanded' : ''}`}>
      <div className="theatre__shade" ref={shadeRef} />
      <div className={`theatre__frame ${slot ? 'is-docked' : 'is-mini'}${size.resizing ? ' is-resizing' : ''}`} ref={frameRef}
        style={{ '--mini-width': size.width ? `${size.width}px` : undefined }} role="region" aria-label={`Player: ${playing.title}`}>
        <Player data={playing.source.data} />
        {slot ? null : (
          <>
            <button type="button" className="mini-btn mini-btn--back" onClick={goBack} aria-label={`Back to ${playing.title}`} title={`Back to ${playing.title}`}>
              <Icon name="expand" size={18} />
            </button>
            <button type="button" className="mini-btn mini-btn--stop" onClick={stop} aria-label="Stop the video" title="Stop">
              <Icon name="close" size={18} />
            </button>
            <div className="mini-grip mini-grip--right" {...size.grip('right')} />
            <div className="mini-grip mini-grip--bottom" {...size.grip('bottom')} />
            <button type="button" className="mini-grip mini-grip--corner" {...size.grip('corner')} onKeyDown={size.onKeyDown}
              aria-label="Change the size (arrow keys)" title="Drag to change the size, double-click to reset" />
          </>
        )}
      </div>
      {expanded ? (
        <button type="button" className="theatre__exit" ref={exitRef} onClick={close} aria-label="Leave fullscreen" title="Leave fullscreen (Esc)">
          <Icon name="shrink" size={20} />
        </button>
      ) : null}
    </div>
  );
}
