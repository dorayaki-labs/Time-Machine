// Real pieces of the site, side by side. The theme being edited is applied to
// the whole page, so what these show is exactly what the archive will look like.
import EpisodeCard from '../EpisodeCard.jsx';
import GadgetCard from '../GadgetCard.jsx';
import MovieCard from '../MovieCard.jsx';
import Icon from '../Icon.jsx';
import { getEntries, getGadgets } from '@/lib/catalog.js';

const withPicture = (items) => items.find((item) => item.image?.url) ?? items[0];

export default function StudioPreview() {
  const episode = withPicture(getEntries('anime-2005'));
  const movie = withPicture(getEntries('movies'));
  const gadget = withPicture(getGadgets());
  return (
    <div className="studio-preview" inert>
      <div className="studio-preview__bar">
        <strong>Time Machine</strong><span className="is-active">Anime</span><span>Movies</span><span>Gadgets</span><Icon name="search" size={16} />
      </div>
      <div className="studio-preview__cards">
        <div className="studio-preview__main">
          {episode ? <EpisodeCard entry={episode} /> : null}
          <div className="studio-preview__text">
            <h3>The Time Cloth</h3>
            <p>Wrap something old in it and it is new again. This is how a summary looks, with <a href="/">a link</a> inside.</p>
            <p className="studio-preview__faint mono">22 April 2005 / Episode 5</p>
          </div>
        </div>
        <div className="studio-preview__pair">
          {movie ? <MovieCard entry={movie} /> : null}
          {gadget ? <GadgetCard gadget={gadget} compact /> : null}
        </div>
      </div>
      <div className="btn-row">
        <span className="btn btn--primary">Open episode</span>
        <span className="btn btn--ghost">Contribute</span>
        <span className="chip chip--mono">#5</span>
      </div>
      <div className="field"><input type="text" placeholder="Search episodes" readOnly tabIndex={-1} aria-hidden="true" /></div>
      <p className="studio-preview__status">
        {[['ok', 'Available'], ['warn', 'Partly lost'], ['bad', 'Lost'], ['review', 'In review']].map(([key, label]) => (
          <span key={key}><i style={{ background: `var(--${key})` }} />{label}</span>
        ))}
      </p>
    </div>
  );
}
