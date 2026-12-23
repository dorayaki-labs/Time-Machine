import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation, useNavigate } from 'react-router-dom';
import Icon from './Icon.jsx';
import { isOwner, useAuth } from '@/hooks/useAuth.jsx';
import { burstConfetti } from '@/lib/confetti.js';
import { createSpeaker } from '@/lib/giftSounds.js';
import '@/styles/gift.css';

const SEEN_KEY = 'tm.gift.2026-12';
const CLICKS = 3;
const READING = 7; // seconds before the card can be closed
const SHAKES = [650, 800, 1300]; // as long as the recordings

/** A shake that gets wider with every click; the last one swells and squeezes. */
function shakeFrames(click) {
  const turns = [5, 7, 13][click - 1];
  const angle = [5, 8, 11][click - 1];
  const frames = Array.from({ length: turns }, (_, i) => {
    const side = i % 2 ? 1 : -1;
    const fade = click === CLICKS ? (i + 3) / (turns + 2) : 1 - i / (turns + 1);
    return { transform: `translateX(${side * click * 2 * fade}px) rotate(${side * angle * fade}deg) scale(${1 + (click === CLICKS ? 0.14 * fade : 0.03 * click)})` };
  });
  const end = click === CLICKS ? [{ transform: 'scale(0.82)' }, { transform: 'scale(1.2)' }] : [{ transform: 'none' }];
  return [{ transform: 'none' }, ...frames, ...end];
}

const NEWS = [
  { icon: 'user', title: 'A home page of your own', text: 'Daily picks and the latest episodes when you are signed in.' },
  { icon: 'menu', title: 'Made for phones', text: 'A new menu, and pages that really fit your screen.' },
  { icon: 'expand', title: 'A better player', text: 'Videos grow to fullscreen and back without stopping.' },
  { icon: 'book', title: 'New episode pages', text: 'Sliding screenshots and a switcher that follows you.' },
  { icon: 'archive', title: 'Contributing is fun now', text: 'Pick a card and watch a live preview of what you add.' },
  { icon: 'settings', title: 'More settings', text: 'Turn effects, animations and home sections on or off.' },
];

const seen = () => { try { return localStorage.getItem(SEEN_KEY) === '1'; } catch { return true; } };

function motionOff() {
  const { motion, prefMotion } = document.documentElement.dataset;
  return motion === 'none' || prefMotion === 'off' || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** One picture shown twice: the box and the lid, so that the lid can fly off. */
function Gift() {
  const src = `${import.meta.env.BASE_URL}gift/gift.webp`;
  return (
    <span className="gift__art">
      <img className="gift__box" src={src} alt="" draggable="false" />
      <img className="gift__lid" src={src} alt="" draggable="false" />
    </span>
  );
}

/**
 * The surprise for the December 2026 update: a gift on a black page that shakes
 * and rattles with every click. The third one bursts it into confetti and
 * uncovers the new site. It opens once for the
 * site's owner on the home page, and any time at /gift.
 */
export default function GiftReveal() {
  const { profile } = useAuth();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [stage, setStage] = useState('closed'); // closed, waiting, shaking, burst, news
  const giftRef = useRef(null);
  const canvasRef = useRef(null);
  const doneRef = useRef(null);
  const timers = useRef([]);
  const stopConfetti = useRef(null);
  const clicks = useRef(0);
  const speaker = useRef(null);
  const wanted = pathname === '/gift' || (pathname === '/' && isOwner(profile) && !seen());

  useEffect(() => { if (wanted) setStage((now) => (now === 'closed' ? 'waiting' : now)); }, [wanted]);
  useEffect(() => () => { timers.current.forEach(clearTimeout); stopConfetti.current?.(); }, []);

  // The page underneath is out of reach, and still, until this is over.
  const showing = stage !== 'closed';
  useEffect(() => {
    if (!showing) return undefined;
    const root = document.getElementById('root');
    const { overflow } = document.body.style;
    root?.setAttribute('inert', '');
    document.body.style.overflow = 'hidden';
    giftRef.current?.focus({ preventScroll: true });
    try { speaker.current = createSpeaker(); } catch { /* no sound, the show goes on */ }
    return () => { speaker.current?.close(); speaker.current = null; root?.removeAttribute('inert'); document.body.style.overflow = overflow; };
  }, [showing]);

  const later = (fn, ms) => timers.current.push(setTimeout(fn, ms));

  const hit = () => {
    if (stage !== 'waiting') return;
    const calm = motionOff();
    clicks.current += 1;
    const click = clicks.current;
    speaker.current?.play(`shake-${click}`);
    if (!calm) {
      const art = giftRef.current.querySelector('.gift__art');
      art.getAnimations().forEach((animation) => animation.cancel());
      art.animate(shakeFrames(click), { duration: SHAKES[click - 1], easing: 'linear', fill: click === CLICKS ? 'forwards' : 'none' });
    }
    if (click < CLICKS) return;
    setStage('shaking');
    later(explode, SHAKES[click - 1]);
  };

  const explode = () => {
    const calm = motionOff();
    const box = giftRef.current.getBoundingClientRect();
    if (!calm) stopConfetti.current = burstConfetti(canvasRef.current, { x: box.left + box.width / 2, y: box.top + box.height * 0.45 });
    speaker.current?.play('chime');
    try { localStorage.setItem(SEEN_KEY, '1'); } catch { /* it may show again */ }
    if (pathname !== '/') navigate('/', { replace: true });
    setStage('burst');
    later(() => setStage('news'), calm ? 0 : 1000);
  };

  const [wait, setWait] = useState(READING);
  useEffect(() => {
    if (stage !== 'news') { setWait(READING); return undefined; }
    const ends = performance.now() + READING * 1000;
    const timer = setInterval(() => {
      const left = Math.max(0, Math.ceil((ends - performance.now()) / 1000));
      setWait(left);
      if (!left) clearInterval(timer);
    }, 100);
    return () => clearInterval(timer);
  }, [stage]);

  const finish = useCallback(() => { clicks.current = 0; setStage('closed'); }, []);
  useEffect(() => {
    if (stage !== 'news') return undefined;
    doneRef.current?.focus({ preventScroll: true });
    const onKey = (e) => { if (e.key === 'Escape' && !wait) finish(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [stage, finish, wait]);

  if (!showing) return null;
  return createPortal(
    <div className={`gift is-${stage}`} role="dialog" aria-modal="true" aria-label="A surprise">
      <div className="gift__black" />
      {stage !== 'news' ? (
        <button type="button" className="gift__button" ref={giftRef} onClick={hit} aria-label="Open the gift: click three times">
          <Gift />
        </button>
      ) : (
        <section className="gift__news" aria-labelledby="gift-title">
          <p className="gift__from">A gift from sneykk</p>
          <h2 id="gift-title">Time Machine got a big update!</h2>
          <ul>
            {NEWS.map((item) => (
              <li key={item.title}>
                <span className="gift__icon"><Icon name={item.icon} size={20} /></span>
                <span><strong>{item.title}</strong><span>{item.text}</span></span>
              </li>
            ))}
          </ul>
          <button type="button" className={`btn btn--primary gift__done${wait ? ' is-waiting' : ''}`} ref={doneRef} aria-disabled={wait > 0} onClick={() => { if (!wait) finish(); }}>
            <span>Take a look</span> {wait ? <span className="mono">{wait}</span> : <Icon name="arrowRight" size={16} />}
          </button>
        </section>
      )}
      <span className="gift__flash" />
      <canvas className="gift__confetti" ref={canvasRef} aria-hidden="true" />
    </div>,
    document.body,
  );
}
