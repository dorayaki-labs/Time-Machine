// Live preview beside a contribution form: the card the answers would give,
// between blank cards, so it reads as one of many in a catalogue.
import MediaCard from './MediaCard.jsx';
import EpisodeCard from './EpisodeCard.jsx';
import MovieCard from './MovieCard.jsx';
import { getCharacter, getEntry, getGadget, previewRecord } from '@/lib/catalog.js';
import { normalizeUrl } from '@/lib/contributionForms.js';
import { segmentName, segmentsOf } from '@/lib/segmentDraft.js';

const text = (value) => String(value ?? '').trim();
const urls = (value) => text(value).split(/\r?\n/).map(normalizeUrl).filter((line) => /^https?:\/\/\S+$/i.test(line));

/* ---------- answers -> records ---------- */

function newEntry(values) {
  const movie = values.version === 'movie';
  const story = {
    title: { en: text(values.title) || 'Your title', ja: null },
    alternateTitles: text(values.alternateTitle) ? [text(values.alternateTitle)] : [],
    summary: null, description: text(values.description) || null,
    image: { url: null, alt: null }, screenshots: [], characters: [], gadgets: [], voiceActors: [],
  };
  const written = segmentsOf(values).map((segment, i) => ({
    ...segment,
    id: `preview-0${i + 1}`,
    title: segmentName(segment) ? segment.title : { en: 'Your title', ja: null },
    image: { ...segment.image, url: urls(segment.image?.url)[0] ?? null },
  }));
  const segments = written.length ? written : [{ id: 'preview-01', segmentNumber: 1, ...story }];
  return {
    ...story,
    image: segments.find((s) => s.image.url)?.image ?? story.image,
    id: 'preview', url: '/', number: text(values.number) || '?',
    kind: movie ? 'movie' : 'episode', seriesId: movie ? 'movies' : values.version || 'anime-2005',
    release: { date: text(values.releaseDate) || null }, sources: [], availability: 'no-source',
    ...(movie ? { summary: story.description } : { title: segments[0].title, segments }),
  };
}

// The names people are likely to type for a field, and where each one lives.
const FIELD_PATHS = {
  title: 'title.en', 'english title': 'title.en', 'title.en': 'title.en', 'japanese title': 'title.ja', 'title.ja': 'title.ja',
  date: 'release.date', 'release date': 'release.date', 'release.date': 'release.date',
  summary: 'summary', synopsis: 'description', description: 'description',
};

/** Returns the entry with a change to its story (first segment) or itself. */
function withStory(entry, change) {
  if (!entry.segments?.length) return { ...entry, ...change(entry) };
  const segments = entry.segments.map((seg, i) => (i === 0 ? { ...seg, ...change(seg) } : seg));
  return { ...entry, segments, image: segments.find((s) => s.image?.url)?.image ?? entry.image };
}

function corrected(entry, values) {
  let path = FIELD_PATHS[text(values.field).toLowerCase()];
  const value = text(values.proposed);
  if (!path || !value) return entry;
  if (path === 'release.date') return { ...entry, release: { ...entry.release, date: value } };
  if (entry.kind === 'movie' && path === 'description') path = 'summary';
  const [key, language] = path.split('.');
  return withStory(entry, (story) => ({ [key]: language ? { ...story[key], [language]: value } : value }));
}

function withImages(entry, values) {
  const found = urls(values.urls);
  if (!found.length) return entry;
  const alts = text(values.alts).split(/\r?\n/);
  const shots = found.map((url, i) => ({ url, alt: alts[i] ?? '' }));
  return withStory(entry, (story) => (values.kind === 'screenshot'
    ? { screenshots: [...(story.screenshots ?? []), ...shots] }
    : { image: shots[0] }));
}

/* ---------- card among blank neighbours ---------- */

function Report({ items }) {
  const filled = items.filter(([, value]) => text(value));
  if (!filled.length) return null;
  return (
    <dl className="give-facts">
      {filled.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{text(value)}</dd></div>)}
    </dl>
  );
}

/* A blank card: an empty picture and two pills where the text would be. */
function Blank({ kind, width = 84 }) {
  return (
    <div className="give-blank" aria-hidden="true">
      <div className={`give-blank__art media media--${kind}`} />
      <div className="give-blank__text"><span style={{ width: `${width}%` }} /><span style={{ width: `${width - 28}%` }} /></div>
    </div>
  );
}

/* One column with the real card in the middle. The blank ones above and below
   are partly out of view and fade out at the top and bottom. */
function Layout({ card, kind = 'episode', report = [] }) {
  return (
    <>
      <div className={`give-stage give-stage--${kind}`}>
        <div className="give-wall">
          <Blank kind={kind} width={80} />
          {card}
          <Blank kind={kind} width={68} />
        </div>
      </div>
      <Report items={report} />
    </>
  );
}

function ProfilePreview({ kind, values }) {
  const known = kind === 'character' ? getCharacter(text(values.characterId)) : getGadget(text(values.gadgetId));
  const image = known?.image?.url ?? null;
  const name = text(values.nameEn) || known?.name?.en || (kind === 'character' ? 'Character name' : 'Gadget name');
  const description = text(values.description) || known?.description;
  const card = (
    <MediaCard to="/" kind={kind} seed={known?.id ?? 'preview'} image={image} title={name} subtitle={text(values.nameJa) || known?.name?.ja || null}>
      {description ? <p className="media-card__desc">{description}</p> : null}
    </MediaCard>
  );
  const report = [['Also called', values.aliases], ['How it works', values.howItWorks], ['First seen', values.firstAppearance]];
  return <Layout card={card} kind={kind} report={report} />;
}

export default function ContributePreview({ category, values }) {
  const option = (name) => category.fields().find((f) => f.name === name)?.options?.find((o) => o.value === values[name])?.label;
  if (category.id === 'character' || category.id === 'gadget') return <ProfilePreview kind={category.id} values={values} />;

  let entry = category.id === 'missing-entry' ? newEntry(values) : getEntry(text(values.entryId));
  let report = [];
  if (entry && category.id === 'images') entry = withImages(entry, values);
  if (entry && category.id === 'metadata-correction') entry = corrected(entry, values);
  if (category.id === 'metadata-correction') report = [['Changing', values.field], ['Now', values.existing], ['Should be', values.proposed]];
  if (category.id === 'broken-source') report = [['Problem', option('problem')], ['Which video', values.sourceId], ['Details', values.details]];
  if (category.id === 'images') report = [['Type', option('kind')], ['Shows', values.alts]];
  if (category.id === 'source') report = [['Name', values.label], ['Audio', values.language], ['Subtitles', values.subLanguages || option('subtitles')], ['Quality', values.quality]];

  if (!entry) {
    const typed = text(values.entryId);
    const card = (
      <MediaCard to="/" kind="episode" seed="preview" title={typed ? 'No entry with this ID' : 'Your episode or movie'}>
        <p className="media-card__meta">{typed || 'Enter its ID to see it here'}</p>
      </MediaCard>
    );
    return <Layout card={card} report={report} />;
  }
  const card = entry.kind === 'movie'
    ? <MovieCard key={entry.image?.url ?? 'none'} entry={entry} />
    : <EpisodeCard key={entry.image?.url ?? 'none'} entry={entry} showSeries />;
  return <Layout card={card} kind={entry.kind} report={report} />;
}

/** The card a record file gives, while it is being edited. `bare` is the card alone. */
export function RecordPreview({ entityType, id, record, bare = false }) {
  const entry = previewRecord(entityType, id, record);
  if (entityType === 'character' || entityType === 'gadget') {
    const card = (
      <MediaCard key={entry.image?.url ?? 'none'} to="/" kind={entityType} seed={id} image={entry.image?.url ?? null} title={entry.name?.en || entry.name?.ja || id} subtitle={entry.name?.ja || null}>
        {typeof entry.description === 'string' && entry.description ? <p className="media-card__desc">{entry.description}</p> : null}
      </MediaCard>
    );
    return bare ? card : <Layout card={card} kind={entityType} />;
  }
  const images = [entry.image?.url, ...(entry.segments ?? []).map((s) => s.image?.url)].join();
  const card = entry.kind === 'movie' ? <MovieCard key={images} entry={entry} /> : <EpisodeCard key={images} entry={entry} showSeries />;
  return bare ? card : <Layout card={card} kind={entry.kind} />;
}
