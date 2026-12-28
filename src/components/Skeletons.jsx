// Grey shapes of a page while it loads, instead of a spinner. They are the real
// page's own markup with its text greyed out (Ghost), so lines break, boxes grow
// and everything sits exactly as it will. Change a page, and change it here too.
import { useLayoutEffect, useState } from 'react';
import Icon from './Icon.jsx';
import MetadataSection, { FactList } from './MetadataSection.jsx';
import { AIRED } from './CatalogBrowser.jsx';
import { useAuth } from '@/hooks/useAuth.jsx';
import { useMember } from '@/hooks/useMember.js';
import { displayTitle, SERIES } from '@/lib/catalog.js';
import '@/styles/member-home.css';
import { Bone, HeaderSkeleton } from './ProfileSkeleton.jsx';
import MediaImage from './MediaImage.jsx';
import PageContainer from './PageContainer.jsx';
import ViewSwitch from './ViewSwitch.jsx';

const WAIT = 150; // quick loads show nothing at all: a flash is worse
let showing = 0;
let since = 0;

/** Fades in after a moment. A shape that takes over from another one carries on
 *  from there, so nothing blinks in between. */
export function Skeleton({ label = 'Loading', className = '', children }) {
  const [delay] = useState(() => {
    if (!showing) since = performance.now();
    return WAIT - (performance.now() - since);
  });
  useLayoutEffect(() => { showing += 1; return () => { showing -= 1; }; }, []);
  return <div className={`skeleton ${className}`} role="status" aria-label={label} style={{ animationDelay: `${delay}ms` }}>{children}</div>;
}

const times = (n) => Array.from({ length: n }, (_, i) => i);
/** Text that takes its room, but shows as a grey bar. */
const Ghost = ({ children }) => <span className="ghost">{children}</span>;
const NOTHING = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw=='; // one see-through pixel
const LONG = 'Nobita asks Doraemon for a gadget again, and of course it goes wrong. By the end of the day everybody is running, Gian is angry, and the gadget is back in the pocket where it belongs.';

function Cards({ count = 8, kind = 'episode', grid = 'episodes' }) {
  return (
    <div className={`grid grid--${grid}`}>
      {times(count).map((n) => (
        <article key={n} className="episode-card">
          <div className="episode-card__link">
            <div className="episode-card__art"><div className={`media media--${kind}`} /></div>
            <div className="episode-card__row">
              <div>
                <h3 className="episode-card__title"><Ghost>{n % 3 ? 'The Time Cloth' : 'The Fishing Pond in My Study Room'}</Ghost></h3>
                <p className="episode-card__meta"><Ghost>15 April 2005 · 2 stories</Ghost></p>
              </div>
              <span className="episode-card__num"><Ghost>#{n + 1}</Ghost></span>
            </div>
          </div>
        </article>
      ))}
    </div>
  );
}

function People({ gadgets }) {
  return (
    <div className="grid grid--people">
      {times(8).map((n) => (
        <article key={n} className="media-card">
          <div className="media-card__link">
            <div className="media-card__art"><div className="media media--character" /></div>
            <div className="media-card__body">
              <h3 className="media-card__title"><Ghost>{gadgets ? 'Anywhere Door' : 'Nobita Nobi'}</Ghost></h3>
              <p className="media-card__subtitle"><Ghost>{gadgets ? 'どこでもドア' : '野比のび太'}</Ghost></p>
              <p className="media-card__desc"><Ghost>{LONG}</Ghost></p>
              {gadgets ? null : <p className="media-card__meta"><Ghost>Main characters</Ghost></p>}
            </div>
          </div>
        </article>
      ))}
    </div>
  );
}

/** The search bar, and the filters below it. */
function Controls({ text, sort }) {
  return (
    <>
      <div className={`catalog-controls${sort ? '' : ' catalog-controls--single'}`}>
        <div className="searchbar"><Icon name="search" size={18} className="searchbar__icon" /><input type="search" disabled aria-label={text} /><span className="skeleton__placeholder"><Ghost>{text}</Ghost></span></div>
        {sort ? <div className="dropdown dropdown--sort"><div className="dropdown__box skeleton__dropdown"><Ghost>Episode number (low to high)</Ghost></div></div> : null}
      </div>
      <div className="filter-panel"><div className="filter-panel__toggle"><Icon name="filter" size={18} /><Ghost>Filters</Ghost></div></div>
    </>
  );
}

const PageHead = ({ label, title, lead }) => (
  <header className="page-head">
    <p className="eyebrow"><Ghost>{label}</Ghost></p>
    <h1><Ghost>{title}</Ghost></h1>
    <p className="page-head__lead"><Ghost>{lead}</Ghost></p>
  </header>
);

/** Rows of a list: a picture, a name and a line below it. */
export function ListSkeleton({ rows = 6, label }) {
  return (
    <Skeleton label={label}>
      <div className="activity-list" aria-hidden="true">
        {times(rows).map((n) => (
          <div key={n} className="activity-item">
            <span className="bone bone--round bone--small" />
            <div className="activity-item__body bones"><Bone w={`${58 - (n % 3) * 9}%`} /><Bone w={`${36 - (n % 2) * 8}%`} h="0.8em" /></div>
          </div>
        ))}
      </div>
    </Skeleton>
  );
}

/** Boxes side by side, for charts and settings. */
export function BoxesSkeleton({ boxes = 2, label }) {
  return (
    <Skeleton label={label} className="skeleton__boxes">
      {times(boxes).map((n) => <div key={n} className="skeleton__box"><Bone w="45%" h="1.2em" /><Bone w="90%" /><Bone w="70%" /><Bone w="80%" /><Bone w="50%" /></div>)}
    </Skeleton>
  );
}

const Crumbs = ({ children }) => <nav className="breadcrumb"><Ghost>{children}</Ghost></nav>;
const facts = (labels) => labels.map(([label, value]) => ({ label: <Ghost>{label}</Ghost>, value: <Ghost>{value}</Ghost> }));
const Statuses = () => <div className="status-pair">{['Partially documented', 'Available'].map((text) => <span key={text} className="status"><span className="status__dot" /><Ghost>{text}</Ghost></span>)}</div>;
const FIELDS = ['English title', 'Japanese title', 'Release date', 'Summary', 'Main image', 'Characters', 'Gadgets', 'Voice actors', 'Screenshots'];
const Summary = () => (
  <section className="detail-section synopsis">
    <h2><span className="synopsis__row"><Ghost>Summary text</Ghost></span></h2>
    <p className="prose"><Ghost>{LONG} {LONG}</Ghost></p>
  </section>
);
/** What the reader hears instead of the shapes, which are only for looking at. */
const Shapes = ({ label, known = null, children }) => <Skeleton label={label} className={known ? 'skeleton--known' : ''}><div aria-hidden="true" inert>{children}</div></Skeleton>;

/** With `entry` its card is known already: then only the details are grey. */
export function EpisodeSkeleton({ entry = null }) {
  const label = entry ? `${SERIES[entry.seriesId].label} · Episode ${entry.number}` : null;
  return (
    <PageContainer className="detail">
      <Shapes label="Loading the episode" known={entry}>
        <Crumbs>Archive / Anime (2005) / Episode 1</Crumbs>
        <header className="detail-head">
          <p className="eyebrow">{label ?? <Ghost>Anime (2005) · Episode 1</Ghost>}</p>
          <h1>{entry ? displayTitle(entry) : <Ghost>The Substitution Rope Story</Ghost>}</h1>
          <Statuses />
        </header>
        <div className="detail-columns detail-columns--record">
          <div className="detail-columns__media">
            {entry ? <MediaImage kind="episode" seed={entry.id} src={entry.image?.url ?? null} priority /> : <div className="media media--episode" />}
            <div className="completeness">
              <div className="completeness__bar" />
              <p className="completeness__text"><Ghost>8 of 9 fields documented</Ghost></p>
              <ul className="completeness__list">{FIELDS.map((name) => <li key={name}><Ghost>{name}</Ghost></li>)}</ul>
            </div>
          </div>
          <MetadataSection title={<Ghost>Episode information</Ghost>} className="detail-columns__info">
            <FactList items={facts([['Series', 'Anime (2005)'], ['Episode name', 'Not documented'], ['Episode number', '#1'], ['Segment', '1 of 3'], ['Broadcast date', '15 April 2005'], ['Original language', 'Japanese'], ['Region', 'JP'], ['Preservation', 'Not documented'], ['Record ID', 'anime-2005-0001']])} />
          </MetadataSection>
        </div>
        <Summary />
      </Shapes>
    </PageContainer>
  );
}

export function MovieSkeleton({ entry = null }) {
  return (
    <PageContainer className="detail detail--movie">
      <Shapes label="Loading the movie" known={entry}>
        <Crumbs>Archive / Movies / No. 1</Crumbs>
        <section className="film-record">
          <div className="film-record__poster">{entry ? <MediaImage kind="movie" seed={entry.id} src={entry.image?.url ?? null} priority /> : <div className="media media--movie" />}</div>
          <div className="film-record__main">
            <p className="eyebrow">{entry ? `Movie No. ${entry.number} in release order` : <Ghost>Movie No. 1 in release order</Ghost>}</p>
            <h1>{entry ? displayTitle(entry) : <Ghost>Doraemon: Nobita’s Dinosaur</Ghost>}</h1>
            <p className="detail-head__ja"><Ghost>ドラえもん のび太の恐竜</Ghost></p>
            <Statuses />
            <FactList items={facts([['Archive number', '1'], ['Release date', '15 March 1980'], ['Director', 'Hitoshi Fukutomi'], ['Runtime', '1 h 32 min'], ['Region', 'JP'], ['Record ID', 'movie-0001']])} />
            <p className="film-record__note"><Ghost>The number is an archive sequence in order of release, not an official franchise identifier.</Ghost></p>
          </div>
        </section>
      </Shapes>
    </PageContainer>
  );
}

const ABOUT_SERIES = {
  movies: 'Every Doraemon movie, from Nobita’s Dinosaur in 1980 to today. We’re still adding them, so some are missing.',
  'anime-1973': 'The historical 1973 television series catalogue. Episode records document titles, broadcast dates, and viewing sources as they are contributed.',
  other: 'The 2005 television series catalogue. Episode records document titles, broadcast dates, and viewing sources as they are contributed.',
};

function CatalogueSkeleton({ seriesId }) {
  const movies = seriesId === 'movies';
  const series = SERIES[seriesId] ?? SERIES['anime-2005'];
  return (
    <PageContainer className="catalog">
      <Shapes label="Loading the archive">
        <header className="catalog-header">
          <div className="catalog-header__body">
            <p className="eyebrow"><Ghost>{AIRED[series.id]}</Ghost></p>
            <h1><Ghost>{series.label}</Ghost></h1>
            <p className="catalog-header__desc"><Ghost>{ABOUT_SERIES[seriesId] ?? ABOUT_SERIES.other}</Ghost></p>
            <dl className="stat-row">
              {[['Documented', '64'], ['With available sources', '8'], ['Metadata complete', '0'], ['Years covered', series.yearsCovered]].map(([name, value]) => <div key={name}><dt><Ghost>{name}</Ghost></dt><dd><Ghost>{value}</Ghost></dd></div>)}
            </dl>
          </div>
        </header>
        {movies ? (
          <section className="featured">
            <div className="featured__body">
              <p className="eyebrow"><Ghost>The very first movie</Ghost></p>
              <h2><Ghost>Doraemon: Nobita’s Dinosaur</Ghost></h2>
              <p className="featured__ja"><Ghost>ドラえもん のび太の恐竜</Ghost></p>
              <p className="featured__meta"><Ghost>No. 1 / 15 March 1980 / 1 h 32 min / Directed by Hitoshi Fukutomi</Ghost></p>
              <p className="featured__summary"><Ghost>No synopsis has been documented for this movie yet.</Ghost></p>
              <div className="featured__actions"><span className="btn skeleton__btn">View record</span></div>
            </div>
          </section>
        ) : null}
        {series.historical ? (
          <div className="notice notice--historical"><Icon name="archive" size={18} /><div><Ghost>An archival section. The 1973 adaptation is largely lost media, so it is kept separately from the three main catalogues. Every entry carries its preservation status: survives, partially survives, or lost. Recovered material is welcome.</Ghost></div></div>
        ) : null}
        <Controls sort text={`Search ${movies ? 'movies' : 'episodes'} by title or number`} />
        <div className="results-bar"><p className="results-count"><Ghost>{movies ? 'Showing 1–8 of 8 movies' : 'Showing 1–24 of 64 episodes'}</Ghost></p><div className="skeleton__switch"><ViewSwitch /></div></div>
        <Cards kind={movies ? 'movie' : 'episode'} grid={movies ? 'movies' : 'episodes'} />
      </Shapes>
    </PageContainer>
  );
}

function DirectorySkeleton({ gadgets = false }) {
  return (
    <PageContainer className="directory">
      <Shapes label="Loading the archive">
        {gadgets
          ? <PageHead label="From the 4D pocket" title="Gadgets" lead="Doraemon's inventions from the four-dimensional pocket. Where and when each one appears is worked out from the episode and movie records." />
          : <PageHead label="Doraemon and friends" title="Characters" lead="The people, robots, and relatives of Doraemon’s world. Every appearance on a character’s page is generated from the archive’s catalogues." />}
        <Controls text="Search by name, Japanese name, or alias" />
        <p className="results-count"><Ghost>12 characters</Ghost></p>
        <People gadgets={gadgets} />
      </Shapes>
    </PageContainer>
  );
}

function SearchSkeleton() {
  return (
    <PageContainer className="directory" narrow>
      <Shapes label="Loading the archive">
        <PageHead label="Looking for something?" title="Search the archive" lead="Episodes, movies, characters, and gadgets, by English or Japanese title, alias, or number." />
        <div className="searchbar searchbar--large"><Icon name="search" size={18} className="searchbar__icon" /><input type="search" disabled aria-label="Search" /></div>
      </Shapes>
    </PageContainer>
  );
}

const signedInBefore = () => { try { return Object.keys(localStorage).some((key) => /^sb-.+-auth-token$/.test(key)); } catch { return false; } };

/** Members and guests have different home pages. Until the sign-in has been
 *  read, a kept session says which one is coming. */
export function HomeSkeleton() {
  const { ready } = useAuth();
  const member = useMember();
  return member || (!ready && signedInBefore()) ? <MemberHomeSkeleton /> : <GuestHomeSkeleton />;
}

function MemberHomeSkeleton() {
  return (
    <PageContainer>
      <Shapes label="Loading the home page">
        <div className="member-home">
          <header className="tunnel skeleton__tunnel">
            <div className="tunnel__copy">
              <div className="tunnel__who">
                <span className="bone bone--round skeleton__me" />
                <div><h1><Ghost>Good afternoon, Nobita</Ghost></h1><p><Ghost>Monday 28 December</Ghost></p></div>
              </div>
              <div className="tunnel__stats"><span><strong><Ghost>51</Ghost></strong> <Ghost>sent</Ghost></span><span><strong><Ghost>51</Ghost></strong> <Ghost>accepted</Ghost></span></div>
            </div>
            <div className="tunnel__gang skeleton__gang" />
          </header>
          <section>
            <h2 className="daily__label daily__label--above"><Ghost>Today’s pick</Ghost></h2>
            <div className="daily">
              <div className="media media--episode" />
              <div className="daily__body">
                <p className="daily__label daily__label--inside"><Ghost>Today’s pick</Ghost></p>
                <h3><Ghost>The Substitution Rope Story</Ghost></h3>
                <p className="daily__meta"><Ghost>Anime (2005), episode 8 / 3 June 2005</Ghost></p>
                <p className="daily__summary"><Ghost>{LONG} {LONG}</Ghost></p>
                <span className="btn skeleton__btn daily__open">Open episode</span>
              </div>
            </div>
          </section>
          <section className="member-section"><header className="section-head"><h2><Ghost>Jump back in</Ghost></h2></header><Cards count={4} /></section>
        </div>
      </Shapes>
    </PageContainer>
  );
}

function GuestHomeSkeleton() {
  return (
    <Shapes label="Loading the home page">
      <section className="hero">
        <PageContainer className="hero__inner">
          <div className="hero__copy">
            <p className="eyebrow"><Ghost>The Doraemon community archive</Ghost></p>
            <h1 className="hero__slogan"><Ghost>Every movie, every gadget, every episode.</Ghost></h1>
            <p className="hero__lead"><Ghost>A free, open record of the Doraemon franchise, kept by the people who use it. 175 entries and counting.</Ghost></p>
            <div className="btn-row"><span className="btn skeleton__btn">Browse the archive <Icon name="arrowRight" size={16} /></span><span className="btn skeleton__btn">About the project</span></div>
          </div>
          <div className="hero__art"><img src={NOTHING} alt="" width="960" height="923" /></div>
        </PageContainer>
      </section>
      <PageContainer className="home-section">
        <header className="section-head"><h2><Ghost>The catalogues</Ghost></h2><p><Ghost>Start anywhere, everything links together.</Ghost></p></header>
        <div className="grid home-catalogues">
          {times(3).map((n) => (
            <article key={n} className="media-card">
              <div className="media-card__link">
                <div className="media-card__art"><div className="media media--episode" /></div>
                <div className="media-card__body"><h3 className="media-card__title"><Ghost>Anime (1979)</Ghost></h3><p className="media-card__meta"><Ghost>1979–2005</Ghost></p><p className="media-card__desc"><Ghost>{n === 2 ? 'Every Doraemon movie, from Nobita’s Dinosaur in 1980 to today.' : 'The 1979 television series catalogue.'}</Ghost></p></div>
              </div>
            </article>
          ))}
        </div>
      </PageContainer>
    </Shapes>
  );
}

const TextSkeleton = () => (
  <PageContainer>
    <Shapes>
      <PageHead label="Time Machine" title="Time Machine" lead={LONG} />
      <p className="prose"><Ghost>{LONG} {LONG}</Ghost></p>
      <p className="prose"><Ghost>{LONG}</Ghost></p>
    </Shapes>
  </PageContainer>
);

/** The shape of whatever is at this address, while the archive itself loads. */
export function PageSkeleton({ pathname }) {
  const path = pathname.replace(/\/+$/, '');
  const [, year, entry] = /^\/(?:anime|historical)\/(\d+)(\/.+)?$/.exec(path) ?? [];
  if (!path) return <HomeSkeleton />;
  if (year) return entry ? <EpisodeSkeleton /> : <CatalogueSkeleton seriesId={`anime-${year}`} />;
  if (path === '/movies') return <CatalogueSkeleton seriesId="movies" />;
  if (path.startsWith('/movies/')) return <MovieSkeleton />;
  if (path === '/characters' || path === '/gadgets') return <DirectorySkeleton gadgets={path === '/gadgets'} />;
  if (path === '/search') return <SearchSkeleton />;
  if (/^\/account(\/|$)/.test(path)) return <PageContainer className="my-profile"><Skeleton label="Loading the profile"><HeaderSkeleton /></Skeleton></PageContainer>;
  return <TextSkeleton />;
}
