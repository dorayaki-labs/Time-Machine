import { useLayoutEffect, useRef, useState } from 'react';
import Icon from './Icon.jsx';

function motionOff() {
  const { motion, prefMotion } = document.documentElement.dataset;
  return motion === 'none' || prefMotion === 'off' || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * The full synopsis, straight on the page: its first lines fade out, and the
 * heading row (book, title, arrow) slides the rest open. It stays open when the
 * reader changes story. A text that already fits has no arrow.
 */
export default function Synopsis({ text, missing }) {
  const [open, setOpen] = useState(false);
  const [long, setLong] = useState(true);
  const clipRef = useRef(null);
  const from = useRef(null); // height before a click, for the slide

  useLayoutEffect(() => {
    const clip = clipRef.current;
    if (!clip) return undefined;
    // Measured on the text: the box itself changes size as it opens.
    const measure = () => setLong(clip.firstElementChild.offsetHeight > parseFloat(getComputedStyle(clip).getPropertyValue('--preview')) * parseFloat(getComputedStyle(clip).fontSize) + 4);
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [text]);

  useLayoutEffect(() => {
    const clip = clipRef.current;
    if (!clip || from.current === null) return;
    const start = from.current;
    from.current = null;
    if (motionOff()) return;
    clip.getAnimations().forEach((animation) => animation.cancel());
    const end = clip.offsetHeight;
    clip.animate(
      [{ height: `${start}px`, maxHeight: `${start}px` }, { height: `${end}px`, maxHeight: `${end}px` }],
      { duration: 300, easing: 'cubic-bezier(0.4, 0, 0.15, 1)' },
    );
  }, [open]);

  const toggle = () => { from.current = clipRef.current.offsetHeight; setOpen((value) => !value); };
  const title = <><Icon name="book" size={20} /> <span>Full synopsis</span></>;

  return (
    <section id="synopsis" className={`detail-section synopsis${open ? ' is-open' : ''}${long ? ' is-long' : ''}`} aria-labelledby="synopsis-title">
      <h2 id="synopsis-title">
        {text && long ? (
          <button type="button" className="synopsis__row" aria-expanded={open} aria-controls="synopsis-text" onClick={toggle}>
            {title}
            <Icon name="chevronDown" size={24} className="synopsis__arrow" />
          </button>
        ) : <span className="synopsis__row">{title}</span>}
      </h2>
      {text ? (
        <div id="synopsis-text" className="synopsis__clip" ref={clipRef}><p className="prose">{text}</p></div>
      ) : <p className="muted">{missing}</p>}
    </section>
  );
}
