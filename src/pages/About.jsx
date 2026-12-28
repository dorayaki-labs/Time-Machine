// About: what this is, in plain words, beside a few pictures from the archive.

import { Link } from 'react-router-dom';
import PageContainer from '@/components/PageContainer.jsx';
import Icon from '@/components/Icon.jsx';
import DiscordMark, { DISCORD_INVITE_URL } from '@/components/DiscordMark.jsx';
import useDocumentTitle from '@/hooks/useDocumentTitle.js';
import { displayTitle, getCharacters, getEntries, getEntry, getGadgets, SERIES } from '@/lib/catalog.js';
import { DOOR_ART, LOGO } from '@/config.js';

const REPOSITORY = 'https://github.com/dorayaki-labs/time-machine';
const PICTURES = ['anime-1979-0003', 'anime-2005-0008', 'anime-2005-0001', 'anime-2005-0002'];

function Part({ icon, title, children }) {
  return (
    <section className="about__part">
      <h2><Icon name={icon} size={22} /> {title}</h2>
      {children}
    </section>
  );
}

export default function About() {
  useDocumentTitle('About');
  const pictures = PICTURES.map(getEntry).filter((entry) => entry?.image?.url).slice(0, 3);
  const characters = getCharacters().filter((c) => c.image?.url);
  const shelves = [
    ['play', SERIES['anime-1979'].basePath, 'Anime (1979)', `${getEntries('anime-1979').length} episodes`],
    ['play', SERIES['anime-2005'].basePath, 'Anime (2005)', `${getEntries('anime-2005').length} episodes`],
    ['clock', SERIES['anime-1973'].basePath, 'Anime (1973)', `${getEntries('anime-1973').length} stories`],
    ['film', '/movies', 'Movies', `${getEntries('movies').length} so far`],
    ['user', '/characters', 'Characters', `${getCharacters().length} so far`],
    ['gadget', '/gadgets', 'Gadgets', `${getGadgets().length} so far`],
  ];

  return (
    <PageContainer className="about">
      <header className="about__top">
        <div>
          <h1>About <img src={LOGO} alt="Time Machine" width="900" height="244" /></h1>
          <p className="about__lead">
            A fan-made archive of Doraemon. We’re putting every episode, movie, character and gadget
            in one place.
          </p>
        </div>
        <img className="about__art" src={DOOR_ART} alt="" width="760" height="1222" />
      </header>

      <div className="about__columns">
        <div className="about__text">
          <Part icon="search" title="Why?">
            <p>
              Try finding out when one specific Doraemon episode aired. You end up on a bunch of
              different websites, and half of them don’t agree. Here it’s on one page: the date, the
              Japanese title, who’s in it and where to watch it.
            </p>
          </Part>

          <Part icon="archive" title="What’s in here">
            <ul className="about__shelves">
              {shelves.map(([icon, to, name, count]) => (
                <li key={to}><Link to={to}><Icon name={icon} size={18} /> <strong>{name}</strong> <span>{count}</span></Link></li>
              ))}
            </ul>
          </Part>

          <Part icon="film" title="The lost series">
            <p>
              There was a Doraemon anime before the famous one. It came out in 1973, and most of it is
              gone. We made a page for all 52 stories anyway. If you know anything about them, please
              add it!
            </p>
            <p><Link className="text-link" to="/historical/1973">See the 1973 series</Link></p>
          </Part>

          <Part icon="edit" title="Can I help?">
            <p>
              Yes please! Sign in with Discord, open any page and press <strong>Edit this entry</strong>.
              Someone on the team checks it before it goes online, and you get credit for it.
            </p>
            <p><Link className="text-link" to="/contribute">How to contribute</Link></p>
          </Part>

          <Part icon="book" title="Good to know">
            <ul className="about__notes">
              <li><Icon name="external" size={18} /> <span>We don’t host any videos. They’re on other websites, and we show you where.</span></li>
              <li><Icon name="eyeOff" size={18} /> <span>There are no ads, and you don’t need an account to look around.</span></li>
              <li><Icon name="user" size={18} /> <span>We’re just fans. We have nothing to do with the companies that own Doraemon.</span></li>
              <li><Icon name="eye" size={18} /> <span>Every change to the archive is public <a className="text-link" href={REPOSITORY} target="_blank" rel="noreferrer noopener">on GitHub</a>.</span></li>
            </ul>
          </Part>
        </div>

        <div className="about__pictures">
          {pictures.map((entry) => (
            <Link key={entry.id} to={entry.url}>
              <img src={entry.image.url} alt={entry.image.alt ?? ''} loading="lazy" />
              <span>{displayTitle(entry)}, {SERIES[entry.seriesId].short} series</span>
            </Link>
          ))}
        </div>
      </div>

      {characters.length ? (
        <section className="about__faces" aria-labelledby="about-faces">
          <h2 id="about-faces">Who’s who</h2>
          <ul>
            {characters.map((c) => (
              <li key={c.id}><Link to={`/characters/${c.id}`}><img src={c.image.url} alt="" loading="lazy" /> <span>{c.name.en}</span></Link></li>
            ))}
          </ul>
        </section>
      ) : null}

      <footer className="about__end">
        <p>Run by piesimp and sneykk, with a lot of help from <Link className="text-link" to="/credits">these people</Link>.</p>
        <a className="btn btn--ghost" href={DISCORD_INVITE_URL} target="_blank" rel="noreferrer noopener"><DiscordMark size={18} /> Talk to us on Discord</a>
      </footer>
    </PageContainer>
  );
}
