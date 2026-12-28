import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { reloadCatalog, whenFresh } from '@/lib/catalog.js';
import '@/styles/pull.css';

const FAR_ENOUGH = 72; // px the dorayaki has to come down
const FURTHEST = 104;
// Pages where someone may be in the middle of writing something.
const NOT_HERE = /^\/(play|staff|owner|contribute|customize|settings|account\/settings)(\/|$)/;
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Whether a finger here is pulling the page itself, and not something on it. */
function pullsPage(target) {
  if (window.scrollY > 0 || document.body.style.overflow === 'hidden') return false;
  if (!target.closest?.('main, .site-footer') || target.closest('[role="dialog"], input, textarea, select, iframe, video')) return false;
  for (let node = target; node && node !== document.body; node = node.parentElement) if (node.scrollTop > 0) return false;
  return true;
}

/** Phones: pull the page down at its top, and a dorayaki spins while the archive
 *  looks for something new. The browser's own version is off (global.css). */
export default function PullToRefresh({ onRefreshed }) {
  const { pathname } = useLocation();
  const [phase, setPhase] = useState('idle'); // idle, pull, ready, busy, done
  const [message, setMessage] = useState('');
  const boxRef = useRef(null);
  const busy = useRef(false);
  const refreshed = useRef(onRefreshed);
  useEffect(() => { refreshed.current = onRefreshed; });

  useEffect(() => {
    if (NOT_HERE.test(pathname)) return undefined;
    let from = null;
    let down = 0;
    const place = (px) => { boxRef.current?.style.setProperty('--down', `${px}px`); boxRef.current?.style.setProperty('--turn', `${px * 4}deg`); };

    const move = (event) => {
      const touch = event.touches[0];
      const x = touch.clientX - from.x;
      const y = touch.clientY - from.y;
      if (!down) {
        if (Math.hypot(x, y) < 6) return;
        if (event.touches.length > 1 || y <= 0 || Math.abs(x) > y) { stop(); return; } // scrolling, or swiping sideways
      }
      if (event.cancelable) event.preventDefault();
      // The further it is, the harder it pulls.
      down = Math.max(0.1, FURTHEST * (1 - Math.exp(-Math.max(0, y) / 130)));
      place(down);
      setPhase(down >= FAR_ENOUGH ? 'ready' : 'pull');
    };
    const stop = () => {
      from = null;
      document.removeEventListener('touchmove', move);
    };
    const start = (event) => {
      if (busy.current || from || event.touches.length > 1 || !pullsPage(event.target)) return;
      from = { x: event.touches[0].clientX, y: event.touches[0].clientY };
      down = 0;
      boxRef.current?.style.setProperty('--top', `${document.querySelector('.site-header')?.getBoundingClientRect().bottom ?? 0}px`);
      // Only while pulling: a listener that can stop scrolling slows all of it.
      document.addEventListener('touchmove', move, { passive: false });
    };
    const end = (event) => {
      if (!from) return;
      stop();
      if (event.type === 'touchend' && down >= FAR_ENOUGH) refresh(); else { place(0); setPhase('idle'); }
    };

    const refresh = async () => {
      busy.current = true;
      place(FAR_ENOUGH);
      setPhase('busy');
      let text;
      try {
        const [changed] = await Promise.all([whenFresh().then(reloadCatalog), pause(800)]);
        text = changed ? 'Something new arrived!' : 'Everything is up to date';
      } catch {
        text = navigator.onLine ? 'Could not look for anything new' : 'No internet right now';
      }
      setMessage(text);
      setPhase('done');
      refreshed.current(); // lists that do not come from the archive, like the log
      await pause(1500);
      place(0);
      setPhase('idle');
      await pause(300);
      setMessage('');
      busy.current = false;
    };

    document.addEventListener('touchstart', start, { passive: true });
    document.addEventListener('touchend', end);
    document.addEventListener('touchcancel', end);
    return () => {
      stop();
      if (!busy.current) { place(0); setPhase('idle'); }
      document.removeEventListener('touchstart', start);
      document.removeEventListener('touchend', end);
      document.removeEventListener('touchcancel', end);
    };
  }, [pathname]);

  return (
    <div ref={boxRef} className={`pull is-${phase}`}>
      <span className="pull__plate" aria-hidden="true"><Dorayaki /></span>
      <span className="pull__text" role="status">{message}</span>
    </div>
  );
}

function Dorayaki() {
  return (
    <svg className="pull__dorayaki" viewBox="0 0 64 64" width="42" height="42">
      <mask id="dorayaki-bites">
        <rect width="64" height="64" fill="#fff" />
        <g className="pull__bites" fill="#000"><path d="M70 8a10 10 0 0 0-20 6 9 9 0 0 0-5 13 9 9 0 0 0 1 14 10 10 0 0 0 24 12z" /><path d="M70 0H36a9 9 0 0 0-8 14 9 9 0 0 0-3 14 9 9 0 0 0 2 13 9 9 0 0 0 5 14h38z" /><path d="M0 0h64v64H0z" /></g>
      </mask>
      <g mask="url(#dorayaki-bites)" stroke="#1b1b1b" strokeWidth="2.6" strokeLinejoin="round">
        <path d="M6 36c1 11 12 17 26 17s25-6 26-17z" fill="#b4531f" />
        <path d="M5 34c0-4 4-5 27-5s27 1 27 5-5 7-27 7-27-3-27-7z" fill="#fbe9c6" />
        <path d="M9 34.500q23 5 46 0" fill="none" stroke="#5b2415" strokeWidth="3.600" strokeLinecap="round" />
        <path d="M5 32C5 18 16 11 32 11s27 7 27 21c-8 3-46 3-54 0z" fill="#c4622a" />
        <path d="M15 23c3-4 8-6 13-6.500" fill="none" stroke="#e79a5f" strokeWidth="3" strokeLinecap="round" />
      </g>
    </svg>
  );
}
