import { useCallback, useState } from 'react';

const KEY = 'tm-mini-width';
const SHAPE = 16 / 9;
const STEP = 24;

const read = () => { try { return Number(localStorage.getItem(KEY)) || null; } catch { return null; } };
const save = (width) => { try { if (width) localStorage.setItem(KEY, String(width)); else localStorage.removeItem(KEY); } catch { /* storage is off */ } };

/** How much wider the player gets when an edge is pulled by (x, y). */
const PULL = {
  right: (x) => x,
  bottom: (_x, y) => y * SHAPE,
  corner: (x, y) => ((x * SHAPE + y) * SHAPE) / (SHAPE * SHAPE + 1), // along the diagonal
};

/**
 * The width the reader gave the mini player, remembered in this browser; null
 * is the ordinary one. player.css keeps it within the window. `grip(edge)` are
 * the props of a handle.
 */
export default function useMiniSize(frameRef) {
  const [width, setWidth] = useState(read);
  const [resizing, setResizing] = useState(false);

  // What it really became, so the next pull starts where this one stopped.
  const keep = useCallback(() => {
    const real = frameRef.current?.offsetWidth;
    if (real) { setWidth(real); save(real); }
  }, [frameRef]);

  const grip = (edge) => ({
    onPointerDown: (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      const handle = e.currentTarget;
      const start = { x: e.clientX, y: e.clientY, width: frameRef.current.offsetWidth };
      handle.setPointerCapture(e.pointerId);
      setResizing(true);
      const move = (m) => setWidth(Math.max(1, Math.round(start.width + PULL[edge](m.clientX - start.x, m.clientY - start.y))));
      const end = () => {
        handle.removeEventListener('pointermove', move);
        handle.removeEventListener('lostpointercapture', end);
        setResizing(false);
        keep();
      };
      handle.addEventListener('pointermove', move);
      handle.addEventListener('lostpointercapture', end);
    },
    onDoubleClick: () => { setWidth(null); save(null); },
  });

  const onKeyDown = (e) => {
    const by = { ArrowRight: STEP, ArrowDown: STEP, ArrowLeft: -STEP, ArrowUp: -STEP }[e.key];
    if (!by) return;
    e.preventDefault();
    setWidth(frameRef.current.offsetWidth + by);
    requestAnimationFrame(keep);
  };

  return { width, resizing, grip, onKeyDown };
}
