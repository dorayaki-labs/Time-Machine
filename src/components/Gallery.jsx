import { useEffect, useRef, useState } from 'react';
import Icon from './Icon.jsx';
import { pictureAt, positionsBetween, shortestStep } from '@/lib/carousel.js';

/**
 * Screenshot carousel: a strip that slides, with the neighbours fading out at
 * both edges, prev/next controls, swiping, and a filmstrip
 * of thumbnails underneath. Keyboard users get arrows and a counter; clicking
 * the frame opens the lightbox for full-size viewing. Images are lazy-loaded,
 * and reduced-motion users get no slide transition (global CSS handles that).
 */
export default function Gallery({ screenshots = [], title }) {
  const usable = screenshots.filter((s) => s && (s.url || s.data));
  const count = usable.length;
  // An endless position: it keeps counting past the last picture, so the strip
  // always travels one way and never has to jump back to the start.
  // `offset` shifts which picture sits where; `was` is the one being faded out.
  const [{ position, from, offset, was }, setStrip] = useState({ position: 0, from: 0, offset: 0, was: null });
  const touchX = useRef(null);
  const [lightbox, setLightbox] = useState(null);

  const active = count ? pictureAt(position + offset, count) : 0;

  const move = (by) => setStrip((strip) => ({ position: strip.position + by, from: strip.position, offset: strip.offset, was: null }));
  const step = (dir) => { if (count > 1) move(dir); };
  // A thumbnail click normally slides the short way round. When that way runs
  // against the side that was clicked (first to last, or back), the strip
  // slides one step toward the click and the pictures on it fade into the
  // chosen ones on the way.
  const show = (i) => {
    if (i === active) return;
    const by = shortestStep(active, i, count);
    const clicked = Math.sign(i - active);
    if (Math.sign(by) === clicked) { move(by); return; }
    setStrip((strip) => {
      const next = strip.position + clicked;
      return { position: next, from: strip.position, offset: i - next, was: strip.offset };
    });
  };
  const onTouchStart = (e) => { touchX.current = e.touches.length === 1 ? e.touches[0].clientX : null; };
  const onTouchEnd = (e) => {
    if (touchX.current === null || count < 2) return;
    const moved = e.changedTouches[0].clientX - touchX.current;
    touchX.current = null;
    if (Math.abs(moved) > 40) step(moved < 0 ? 1 : -1);
  };

  useEffect(() => {
    if (!count) return undefined;
    const onKey = (e) => {
      if (lightbox !== null) {
        if (e.key === 'Escape') setLightbox(null);
        if (e.key === 'ArrowRight') setLightbox((i) => (i === null ? null : (i + 1) % count));
        if (e.key === 'ArrowLeft') setLightbox((i) => (i === null ? null : (i - 1 + count) % count));
        return;
      }
      if (e.key === 'ArrowRight') step(1);
      if (e.key === 'ArrowLeft') step(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }); // no dependency array on purpose: count/lightbox stay current

  // While the lightbox is open the page behind it must not scroll: the
  // overlay itself is fixed and centred, so a locked background is exactly
  // the expected behaviour. (The modal component does the same thing.)
  useEffect(() => {
    if (lightbox === null) return undefined;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = previous; };
  }, [lightbox]);

  if (!count) return null;

  return (
    <section className="gallery" aria-label={`Screenshots of ${title}`}>
      <header className="detail-section__head">
        <h2>Screenshots</h2>
        <span className="muted">{count}</span>
      </header>

      <div className="carousel" role="group" aria-roledescription="carousel" aria-label="Screenshots">
        {count > 1 ? (
        <button type="button" className="carousel__nav carousel__nav--prev icon-btn" onClick={() => step(-1)} aria-label="Previous screenshot">
          <Icon name="chevronLeft" size={22} />
        </button>
        ) : null}
        <div className={`carousel__stage${count === 1 ? ' carousel__stage--single' : ''}`} onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
          <div className="carousel__track" style={{ '--position': position }}>
            {(count > 1 ? positionsBetween(from, position) : [0]).map((place) => {
              const i = pictureAt(place + offset, count);
              const shot = usable[i];
              const centred = place === position;
              return (
                <button
                  key={place}
                  type="button"
                  className={`carousel__slide${centred ? ' is-active' : ''}`}
                  style={{ '--place': place }}
                  onClick={() => (centred ? setLightbox(i) : move(place - position))}
                  aria-label={centred ? `Open screenshot ${i + 1} of ${count}` : `Show screenshot ${i + 1} of ${count}`}
                  aria-hidden={centred ? undefined : 'true'}
                  tabIndex={centred ? 0 : -1}
                >
                  <img src={shot.url || shot.data} alt={centred ? shot.alt || `Screenshot ${i + 1} of ${count}` : ''} decoding="async" draggable="false" />
                  {was !== null ? <img key={position} className="carousel__old" src={usable[pictureAt(place + was, count)].url || usable[pictureAt(place + was, count)].data} alt="" draggable="false" /> : null}
                  {centred ? <span className="carousel__counter" aria-hidden="true">{i + 1} / {count}</span> : null}
                </button>
              );
            })}
          </div>
        </div>
        {count > 1 ? (
        <button type="button" className="carousel__nav carousel__nav--next icon-btn" onClick={() => step(1)} aria-label="Next screenshot">
          <Icon name="chevronRight" size={22} />
        </button>
        ) : null}
      </div>

      {count > 1 ? (
        <div className="carousel__strip" role="tablist" aria-label="Choose a screenshot">
          {usable.map((s, i) => (
            <button key={`${s.url || s.data}-${i}`} type="button" role="tab" aria-selected={i === active}
              className={`carousel__thumb${i === active ? ' is-active' : ''}`}
              onClick={() => show(i)} aria-label={`Screenshot ${i + 1}`}>
              <img src={s.url || s.data} alt="" loading="lazy" decoding="async" />
            </button>
          ))}
        </div>
      ) : null}

      {lightbox !== null && usable[lightbox] ? (
        <div className="lightbox" role="dialog" aria-modal="true" aria-label="Screenshot viewer" onMouseDown={(e) => e.target === e.currentTarget && setLightbox(null)}>
          <button type="button" className="lightbox__close icon-btn" onClick={() => setLightbox(null)} aria-label="Close viewer"><Icon name="close" size={20} /></button>
          <button type="button" className="lightbox__nav lightbox__nav--prev icon-btn"
            onClick={() => setLightbox((i) => (i - 1 + count) % count)} aria-label="Previous screenshot"><Icon name="chevronLeft" size={22} /></button>
          <figure className="lightbox__figure">
            <img src={usable[lightbox].url || usable[lightbox].data} alt={usable[lightbox].alt || `Screenshot ${lightbox + 1}`} />
            {usable[lightbox].alt ? <figcaption>{usable[lightbox].alt}</figcaption> : null}
          </figure>
          <button type="button" className="lightbox__nav lightbox__nav--next icon-btn"
            onClick={() => setLightbox((i) => (i + 1) % count)} aria-label="Next screenshot"><Icon name="chevronRight" size={22} /></button>
        </div>
      ) : null}
    </section>
  );
}
