import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import useSlidingThumb from '@/hooks/useSlidingThumb.js';

/**
 * The story switcher of an episode with several segments: a small pill that
 * floats at the bottom of the window, so a reader can change story from
 * anywhere on the page. On phones only the current story shows its name.
 *
 * It is placed in the page where the story content ends. Once that point
 * scrolls into view there is nothing left to switch, and the pill slides away.
 * Rendered into <body> so no page animation can trap its fixed position.
 */
export default function SegmentNav({ segments = [], names = [], current = 0, onSelect }) {
  const endRef = useRef(null);
  const [ended, setEnded] = useState(false);
  const { barRef, thumbRef } = useSlidingThumb('.segment-dock__tab.is-active', current);

  useEffect(() => {
    // The margin counts everything above the window as "in view", so a fast
    // jump past the end is noticed too.
    const observer = new IntersectionObserver(([entry]) => setEnded(entry.isIntersecting), { root: document, rootMargin: '1000000px 0px 0px 0px' });
    if (endRef.current) observer.observe(endRef.current);
    return () => observer.disconnect();
  }, []);

  return (
    <>
      <span ref={endRef} className="segment-dock__end" aria-hidden="true" />
      {createPortal(
        <nav ref={barRef} className={`segment-dock${ended ? ' is-away' : ''}`} aria-label="Stories in this episode" inert={ended}>
          <span ref={thumbRef} className="segment-dock__thumb" aria-hidden="true" />
          {segments.map((seg, i) => {
            const number = seg.segmentNumber ?? i + 1;
            const name = names[i] ?? `Segment ${number}`;
            return (
              <button
                key={seg.id ?? i}
                type="button"
                className={`segment-dock__tab${i === current ? ' is-active' : ''}`}
                aria-current={i === current ? 'true' : undefined}
                aria-label={`Story ${number}: ${name}`}
                title={name}
                onClick={() => onSelect(i)}
              >
                <span className="segment-dock__num">{number}</span>
                <span className="segment-dock__name">{name}</span>
              </button>
            );
          })}
        </nav>,
        document.body,
      )}
    </>
  );
}
