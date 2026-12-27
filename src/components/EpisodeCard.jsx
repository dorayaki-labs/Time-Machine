// The episode card: the picture without anything on it, the text below, and a
// box that only appears under the mouse.
import { Link } from 'react-router-dom';
import MediaImage from './MediaImage.jsx';
import SegmentCover from './SegmentCover.jsx';
import { displayTitle, preservationLabel, SERIES } from '@/lib/catalog.js';
import { formatRelease } from '@/lib/dates.js';

export default function EpisodeCard({ entry, showSeries = false, showPreservation = false }) {
  const stories = Array.isArray(entry.segments) ? entry.segments : [];
  const title = displayTitle(entry);
  const missing = entry.availability !== 'available';
  const facts = [
    showSeries ? SERIES[entry.seriesId].label : null,
    formatRelease(entry.release),
    stories.length > 1 ? `${stories.length} stories` : null,
  ].filter(Boolean).join(' · ');
  return (
    <article className={`episode-card${missing ? ' is-missing' : ''}`}>
      <Link to={entry.url} className="episode-card__link" aria-label={`Episode ${entry.number}: ${title}`}>
        <div className="episode-card__art">
          {stories.filter((s) => s.image?.url).length > 1
            ? <SegmentCover images={stories.map((s) => s.image)} seed={entry.id} />
            : <MediaImage kind="episode" seed={entry.id} src={entry.image?.url ?? null} alt={entry.image?.alt ?? ''} />}
        </div>
        <div className="episode-card__row">
          <div>
            <h3 className="episode-card__title">{title}</h3>
            <p className="episode-card__meta">{facts}{missing ? <span className="episode-card__none">No source yet</span> : null}</p>
            {showPreservation && entry.preservation ? <p className="episode-card__meta">{preservationLabel(entry.preservation)}</p> : null}
          </div>
          <span className="episode-card__num">#{entry.number}</span>
        </div>
      </Link>
    </article>
  );
}
