// The home page for signed-in people: today's picks, where they left off, and
// a few entries that could use their help. Guests get Home.jsx.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import PageContainer from '@/components/PageContainer.jsx';
import Avatar from '@/components/Avatar.jsx';
import CharacterCard from '@/components/CharacterCard.jsx';
import EntryEditDialog from '@/components/EntryEditDialog.jsx';
import EpisodeCard from '@/components/EpisodeCard.jsx';
import GadgetCard from '@/components/GadgetCard.jsx';
import Icon from '@/components/Icon.jsx';
import MediaCard from '@/components/MediaCard.jsx';
import MediaImage from '@/components/MediaImage.jsx';
import Pagination from '@/components/Pagination.jsx';
import ViewSwitch from '@/components/ViewSwitch.jsx';
import { HOME_ART, TUNNEL_STILL, TUNNEL_VIDEO } from '@/config.js';
import { useAppSettings } from '@/hooks/useAppSettings.jsx';
import useDocumentTitle from '@/hooks/useDocumentTitle.js';
import { motionOff } from '@/hooks/useTheatre.js';
import { displayTitle, getAllEntries, getCharacters, getEntries, getEntry, getGadgets, SERIES, SERIES_IDS } from '@/lib/catalog.js';
import { dailyPicks } from '@/lib/dailyPicks.js';
import { formatRelease } from '@/lib/dates.js';
import { paginate, sortEntries } from '@/lib/filters.js';
import { tallyContributions } from '@/lib/profileStats.js';
import { readWatches } from '@/lib/recentWatches.js';
import { fetchMyContributions } from '@/lib/stats.js';
import { CatalogueCard, RecentContributions } from './Home.jsx';
import '@/styles/member-home.css';

function greeting(hour) {
  if (hour < 5) return 'Still up';
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

const RIDE_MS = 1000;

/** Somewhere worth landing: an entry with a picture or a video. */
function anywhere() {
  const places = getAllEntries().filter((e) => e.image?.url || e.sources?.length);
  return places[Math.floor(Math.random() * places.length)] ?? null;
}

/* The gang in the time tunnel. "Surprise me", or a click on the gang, sends
   them off and opens a random episode or movie. */
function Welcome({ member, last }) {
  const { settings } = useAppSettings();
  const [tally, setTally] = useState(null);
  const [riding, setRiding] = useState(false);
  const navigate = useNavigate();
  useEffect(() => {
    let active = true;
    // The greeting works without the numbers, so a failure just hides them.
    fetchMyContributions().then((rows) => { if (active && rows) setTally(tallyContributions(rows)); }).catch(() => {});
    return () => { active = false; };
  }, []);
  useEffect(() => {
    if (!riding) return undefined;
    const timer = setTimeout(() => { const place = anywhere(); if (place) navigate(place.url); else setRiding(false); }, motionOff() ? 0 : RIDE_MS);
    return () => clearTimeout(timer);
  }, [riding, navigate]);
  // The time stream only flows for people who have animations on, and rushes
  // by during a ride.
  const stream = useRef(null);
  useEffect(() => {
    const video = stream.current;
    if (!video) return;
    if (motionOff()) { video.pause(); return; }
    video.muted = true;
    video.playbackRate = riding ? 5 : 1;
    video.play().catch(() => { /* not allowed right now: the still picture stays */ });
  }, [riding, settings.animations]);
  const ride = () => setRiding(true);
  const now = new Date();
  return (
    <header className={`tunnel${riding ? ' is-riding' : ''}`}>
      <div className="tunnel__space" aria-hidden="true">
        <video ref={stream} poster={TUNNEL_STILL} muted loop playsInline preload="auto">
          {TUNNEL_VIDEO.map(([src, type]) => <source key={type} src={src} type={type} />)}
        </video>
      </div>
      <div className="tunnel__copy">
        <div className="tunnel__who">
          <Link to="/account" aria-label="My profile"><Avatar name={member.name} url={member.avatar} size={68} /></Link>
          <div>
            <h1>{greeting(now.getHours())}, {member.name}</h1>
            <p>{now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
          </div>
        </div>
        <div className="btn-row">
          <button type="button" className="btn btn--primary" onClick={ride} disabled={riding}>Surprise me</button>
          {last ? <Link to={last.url} className="btn btn--ghost tunnel__last"><Icon name="play" size={16} /> <span>{displayTitle(last)}</span></Link> : null}
        </div>
        {tally?.submitted ? (
          <Link to="/account" className="tunnel__stats">
            <span><strong>{tally.submitted}</strong> sent</span>
            <span><strong>{tally.accepted}</strong> accepted</span>
            {tally.pending ? <span><strong>{tally.pending}</strong> waiting</span> : null}
          </Link>
        ) : null}
      </div>
      {/* The button beside it does the same, so this one stays out of the tab order. */}
      <button type="button" className="tunnel__gang" onClick={ride} disabled={riding} tabIndex={-1} aria-hidden="true">
        <img src={HOME_ART} alt="" width="960" height="923" />
      </button>
    </header>
  );
}

function Featured({ entry }) {
  const movie = entry.kind === 'movie';
  return (
    <section>
      <h2 className="daily__label daily__label--above">Today's pick</h2>
      <Link to={entry.url} className={`daily${movie ? ' daily--movie' : ''}`}>
        <MediaImage kind={entry.kind} seed={entry.id} src={entry.image?.url ?? null} alt={entry.image?.alt ?? ''} priority />
        <div className="daily__body">
          {/* Wide screens: the label sits in the card. Phones: above it. */}
          <p className="daily__label daily__label--inside">Today's pick</p>
          <h3>{displayTitle(entry)}</h3>
          <p className="daily__meta">{movie ? 'Movie' : `${SERIES[entry.seriesId].label}, episode ${entry.number}`} / {formatRelease(entry.release)}</p>
          {entry.summary ? <p className="daily__summary">{entry.summary}</p> : null}
          <span className="btn btn--primary daily__open">Open {movie ? 'movie' : 'episode'} <Icon name="arrowRight" size={16} /></span>
        </div>
      </Link>
    </section>
  );
}

function Section({ title, note, cards = false, children }) {
  return (
    <section className="member-section">
      <header className={`section-head${cards ? ' section-head--switch' : ''}`}>
        <div><h2>{title}</h2>{note ? <p>{note}</p> : null}</div>
        {cards ? <ViewSwitch /> : null}
      </header>
      {children}
    </section>
  );
}

const ROWS = 3;

/* A card grid cut to its first rows, with the same arrow as the contributions
   to slide the rest open. The number of columns depends on the window and the
   theme's card size, so the cut is measured instead of assumed. */
function ExpandableGrid({ items, renderItem }) {
  const [open, setOpen] = useState(false);
  const [size, setSize] = useState(null);
  const gridRef = useRef(null);

  useLayoutEffect(() => {
    const grid = gridRef.current;
    if (!grid) return undefined;
    const measure = () => {
      const visible = getComputedStyle(grid).gridTemplateColumns.split(' ').length * ROWS;
      const last = grid.children[Math.min(visible, grid.children.length) - 1];
      if (!last) return;
      const cut = last.offsetTop + last.offsetHeight - grid.offsetTop;
      setSize({ visible, cut, full: grid.offsetHeight });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(grid);
    return () => observer.disconnect();
  }, [items.length]);

  const long = size && items.length > size.visible;
  return (
    <div className={`recent-feed${open ? ' is-open' : ''}`}>
      <div className="browse-clip" style={size ? { '--browse-height': `${open || !long ? size.full : size.cut}px` } : undefined}>
        <div className="grid grid--episodes" ref={gridRef}>
          {items.map((item, i) => (
            // Cards out of view cannot be reached with the keyboard either.
            <div key={item.id} className="browse-cell" inert={Boolean(long && !open && i >= size.visible)}>{renderItem(item)}</div>
          ))}
        </div>
      </div>
      {long ? (
        <button
          type="button"
          className="recent-feed__toggle"
          aria-expanded={open}
          aria-label={open ? 'Show fewer episodes' : `Show ${items.length - size.visible} more episodes`}
          onClick={() => setOpen((value) => !value)}
        >
          <Icon name="chevronDown" size={26} />
        </button>
      ) : null}
    </div>
  );
}

const BROWSE = ['anime-2005', 'anime-1979'];

/* The first page of a series, exactly as its own page shows it. The arrows and
   page numbers continue on that page. */
function Browse() {
  const [seriesId, setSeriesId] = useState(BROWSE[0]);
  const navigate = useNavigate();
  const series = SERIES[seriesId];
  const first = paginate(sortEntries(getEntries(seriesId)), 1);
  const openPage = (page) => navigate(page > 1 ? `${series.basePath}?page=${page}` : series.basePath);
  return (
    <section className="member-section">
      <header className="section-head browse-head">
        <h2>All episodes</h2>
        <div className="browse-switch" role="group" aria-label="Choose a series">
          {BROWSE.map((id) => (
            <button key={id} type="button" className={id === seriesId ? 'is-active' : ''} aria-pressed={id === seriesId} onClick={() => setSeriesId(id)}>
              {SERIES[id].short}
            </button>
          ))}
        </div>
        <ViewSwitch />
      </header>
      <div className="browse-grid" key={seriesId}>
        <ExpandableGrid items={first.items} renderItem={(e) => <EpisodeCard entry={e} />} />
      </div>
      <Pagination page={1} pageCount={first.pageCount} onChange={openPage} />
    </section>
  );
}

const listed = (words) => (words.length > 1 ? `${words.slice(0, -1).join(', ')} and ${words.at(-1)}` : words[0]);

export default function MemberHome({ member }) {
  useDocumentTitle();
  const { settings } = useAppSettings();
  const [helping, setHelping] = useState(null); // the record open in the editor
  const entries = getAllEntries();
  const picks = useMemo(
    () => dailyPicks({ entries, characters: getCharacters(), gadgets: getGadgets(), seed: member.id }),
    [entries, member.id],
  );
  const recent = readWatches(member.id).map(getEntry).filter(Boolean).slice(0, 4);

  const meet = settings.homePicks && (picks.character || picks.gadget);
  const help = settings.homeHelp && picks.help.length > 0;

  return (
    <PageContainer className="member-home">
      <Welcome member={member} last={settings.homeRecent ? recent[0] : null} />
      {settings.homePicks && picks.featured ? <Featured entry={picks.featured} /> : null}

      {settings.homeRecent && recent.length ? (
        <Section title="Jump back in" cards>
          <div className="grid grid--episodes">
            {recent.map((e) => (
              // Every card is the same wide shape. A movie's tall poster stands
              // whole in the middle instead of being squeezed into it.
              <MediaCard key={e.id} to={e.url} kind="episode" seed={e.id} image={e.image?.url ?? null} title={displayTitle(e)} glow
                media={e.kind === 'movie' && e.image?.url ? <MediaImage kind="episode" seed={e.id} src={e.image.url} alt={e.image.alt ?? ''} className="media--poster" backdrop /> : null}>
                <p className="media-card__meta">{e.kind === 'movie' ? `Movie / No. ${e.number}` : `${SERIES[e.seriesId].label} / #${e.number}`}</p>
              </MediaCard>
            ))}
          </div>
        </Section>
      ) : null}

      {settings.homePicks && picks.episodes.length ? (
        <Section title="Picked for you today" note="New ones every day." cards>
          <div className="grid grid--episodes">{picks.episodes.map((e) => <EpisodeCard key={e.id} entry={e} showSeries />)}</div>
        </Section>
      ) : null}

      {meet || help ? <div className={meet && help ? 'member-split' : undefined}>
        {meet ? (
          <Section title="Meet today">
            <div className="member-meet">
              {picks.character ? <CharacterCard character={picks.character} compact /> : null}
              {picks.gadget ? <GadgetCard gadget={picks.gadget} compact /> : null}
            </div>
          </Section>
        ) : null}
        {help ? (
          <Section title="Know one of these?" note="Almost finished. Each one only misses a thing or two.">
            <ul className="help-list">
              {picks.help.map(({ item, needs }) => (
                <li key={item.id}>
                  <div>
                    <Link to={item.url ?? (item.id.startsWith('char-') ? `/characters/${item.id}` : `/gadgets/${item.id}`)}>{item.kind ? displayTitle(item) : item.name.en}</Link>
                    <p>{item.kind ? `${SERIES[item.seriesId].label} #${item.number}` : item.id.startsWith('char-') ? 'Character' : 'Gadget'}. Only needs: {listed(needs)}.</p>
                  </div>
                  <button type="button" className="btn btn--ghost btn--sm" onClick={() => setHelping(item)}>Help out</button>
                </li>
              ))}
            </ul>
          </Section>
        ) : null}
      </div> : null}

      <Section title="The catalogues">
        <div className="grid home-catalogues">{SERIES_IDS.map((id) => <CatalogueCard key={id} id={id} />)}</div>
      </Section>

      {settings.homeEpisodes ? <Browse /> : null}

      <Section title="Recent contributions"><RecentContributions /></Section>
      {helping ? <EntryEditDialog entry={helping} onClose={() => setHelping(null)} /> : null}
    </PageContainer>
  );
}
