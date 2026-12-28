// The movie card: the episode card (EpisodeCard.jsx) with a tall poster.
import { Link } from 'react-router-dom';
import MediaImage from './MediaImage.jsx';
import { displayTitle } from '@/lib/catalog.js';
import { formatRelease } from '@/lib/dates.js';

export default function MovieCard({ entry }) {
  const title = displayTitle(entry);
  const missing = entry.availability !== 'available';
  const facts = [formatRelease(entry.release), entry.durationMinutes ? `${entry.durationMinutes} min` : null].filter(Boolean).join(' · ');
  return (
    <article className={`episode-card episode-card--movie${missing ? ' is-missing' : ''}`}>
      <Link to={entry.url} className="episode-card__link" aria-label={`Movie ${entry.number}: ${title}`}>
        <div className="episode-card__art">
          <MediaImage kind="movie" seed={entry.id} src={entry.image?.url ?? null} alt={entry.image?.alt ?? ''} />
        </div>
        <div className="episode-card__row">
          <div>
            <h3 className="episode-card__title">{title}</h3>
            <p className="episode-card__meta">{facts}{missing ? <span className="episode-card__none">No source yet</span> : null}</p>
          </div>
          <span className="episode-card__num">#{entry.number}</span>
        </div>
      </Link>
    </article>
  );
}
