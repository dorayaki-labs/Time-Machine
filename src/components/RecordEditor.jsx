// The structured record editor, shared by the staff archive editor and the
// member "edit & send for review" dialog. Edits the RAW record file (no
// derived catalogue fields), binds deep paths, and offers dropdowns wherever
// a field only has a fixed set of valid values so nobody has to type (and
// mistype) vocabulary like language codes or category ids.

import { useEffect, useMemo, useRef, useState } from 'react';
import Icon from './Icon.jsx';
import PeoplePicker from './PeoplePicker.jsx';
import VideoLinkInput from './VideoLinkInput.jsx';
import UploadButton from './UploadButton.jsx';
import { getLanguages, getCategories, getCharacters, getGadgets, getRawEntry, PRESERVATION_STATUSES } from '@/lib/catalog.js';

/** One field bound to a deep path of the draft record. */
export function RecordField({ label, value, onChange, multiline, rows = 3, optional = true, placeholder, options = null, listId = null, listOptions = null, help, upload = false }) {
  const id = `rf-${label.replace(/\W+/g, '-').toLowerCase()}`;
  return (
    <div className="field">
      <label htmlFor={id}>{label}{optional ? <span className="field__opt"> (optional)</span> : <span className="field__req"> *</span>}</label>
      {options ? (
        <div className="select-wrap">
          <select id={id} value={value ?? ''} onChange={(e) => onChange(e.target.value === '' ? null : e.target.value)}>
            <option value="">Choose…</option>
            {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
          <Icon name="chevronDown" size={16} className="select-wrap__chev" />
        </div>
      ) : listOptions ? (
        <>
          <input id={id} type="text" list={listId} value={value ?? ''} placeholder={placeholder} onChange={(e) => onChange(e.target.value || null)} />
          <datalist id={listId}>{listOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</datalist>
        </>
      ) : multiline ? (
        <textarea id={id} rows={rows} value={value ?? ''} placeholder={placeholder} onChange={(e) => onChange(e.target.value || null)} />
      ) : (
        <input id={id} type="text" value={value ?? ''} placeholder={placeholder} onChange={(e) => onChange(e.target.value || null)} />
      )}
      {upload ? <div className="btn-row"><UploadButton onUploaded={onChange} /></div> : null}
      {help ? <p className="field__help">{help}</p> : null}
    </div>
  );
}

const splitCommas = (text) => String(text ?? '').split(',').map((x) => x.trim()).filter(Boolean);

/** A list typed as text. Keeps the text as typed, so a comma can be typed at all. */
function CommaField({ label, value, onChange }) {
  const [text, setText] = useState(() => (value ?? []).join(', '));
  const own = splitCommas(text).join('\n') === (value ?? []).join('\n');
  return (
    <RecordField label={label} placeholder="Comma-separated" value={own ? text : (value ?? []).join(', ')}
      onChange={(v) => { setText(v ?? ''); onChange(splitCommas(v)); }} />
  );
}

/** Language select options built from data/languages.json. */
export function languageOptions() {
  return getLanguages().map((l) => ({ value: l.code, label: `${l.name}${l.native && l.native !== l.name ? ` (${l.native})` : ''}` }));
}

/** Character category options from data/categories.json. */
export function categoryOptions() {
  return (getCategories().characterCategories ?? []).map((c) => ({ value: c.id, label: c.label }));
}

/** The characters or gadgets of an entry. */
export function IdListField({ label, ids = [], onChange, kind }) {
  return (
    <div className="field span-2">
      <label>{label} <span className="field__opt">(optional)</span></label>
      <PeoplePicker kind={kind} ids={ids} onChange={onChange} label={label} />
    </div>
  );
}

/**
 * Voice actors: repeatable rows.
 *  - On characters: { name, language, version }, a character is voiced by
 *    different people across the 1979/2005 series, so rows carry a version.
 *  - On episodes and movies (withCharacter): { name, characterId, language },
 *    the row is about WHO voiced WHICH character in THIS entry, so it
 *    carries a character instead of a version (each entry is itself a
 *    version). Rows keep no `version` key: legacy values are stripped the
 *    moment the list is edited so committed JSON matches the schema.
 *
 * With `withCharacter`, picking a character loads that character's known
 * voice actors (from the Characters catalogue) as one-click suggestions for
 * the name fields, typing anything else by hand stays fully supported.
 */
function characterVoiceActorOptions(characterId) {
  const character = characterId ? getCharacters().find((c) => c.id === characterId) : null;
  const seen = new Set();
  return (character?.voiceActors ?? [])
    .filter((va) => {
      const name = va?.name?.en ?? va?.name?.ja ?? null;
      if (!name) return false;
      const key = name.toLowerCase();
      if (seen.has(key)) return false; // deduplicate across versions
      seen.add(key);
      return true;
    })
    .map((va) => ({
      label: va.name.en ?? va.name.ja,
      ja: va.name.ja ?? null,
      version: va.version ?? null,
    }));
}

function VoiceActorSuggest({ rowIndex, characterId, onPick }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const options = useMemo(() => characterVoiceActorOptions(characterId), [characterId]);

  useEffect(() => {
    if (!open) return undefined;
    const onDoc = (e) => { if (!ref.current?.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [open]);

  if (options.length === 0) return null; // no known actors: plain manual row

  return (
    <div className="va-suggest" ref={ref}>
      <button type="button" className="btn btn--ghost btn--sm va-suggest__toggle"
        aria-expanded={open} aria-haspopup="listbox"
        onClick={() => setOpen((o) => !o)}
        title="Known voice actors for this character">
        <Icon name="user" size={13} /> Known
      </button>
      {open ? (
        <div className="va-suggest__panel" role="listbox" aria-label={`Known voice actors for ${characterId}`}>
          {options.map((o) => (
            <button key={o.label} type="button" role="option" className="va-suggest__option"
              onClick={() => { onPick(o); setOpen(false); }}>
              <span className="va-suggest__name">{o.label}</span>
              {o.ja && o.ja !== o.label ? <span className="va-suggest__ja" lang="ja">{o.ja}</span> : null}
              {o.version ? <span className="va-suggest__version mono">{o.version}</span> : null}
            </button>
          ))}
        </div>
      ) : null}
      <span className="sr-only">Voice actor {rowIndex} suggestions</span>
    </div>
  );
}

export function VoiceActorRows({ value = [], onChange, withCharacter = false }) {
  const clean = (rows) => rows.map((r) => {
    if (!withCharacter) return r;
    const { version, ...rest } = r;
    return rest;
  });
  const update = (i, patch) => onChange(clean(value.map((r, j) => (j === i ? { ...r, ...patch } : r))));
  const remove = (i) => onChange(clean(value.filter((_, j) => j !== i)));
  const add = () => onChange(clean([...value, withCharacter
    ? { name: { en: '', ja: null }, characterId: null, language: null }
    : { name: { en: '', ja: null }, language: null, version: null }]));
  const langs = languageOptions();
  return (
    <div className="field span-2">
      <label>Voice actors <span className="field__opt">{withCharacter ? '(who voiced which character in this entry)' : '(who voiced this character)'}</span></label>
      {value.map((v, i) => (
        <div key={i} className="repeat-row">
          <input type="text" placeholder="Name (English)" value={v.name?.en ?? ''} onChange={(e) => update(i, { name: { ...v.name, en: e.target.value || null } })} aria-label={`Voice actor ${i + 1} English name`} />
          <input type="text" placeholder="Name (Japanese)" lang="ja" value={v.name?.ja ?? ''} onChange={(e) => update(i, { name: { ...v.name, ja: e.target.value || null } })} aria-label={`Voice actor ${i + 1} Japanese name`} />
          <div className="select-wrap">
            <select value={v.language ?? ''} onChange={(e) => update(i, { language: e.target.value || null })} aria-label={`Voice actor ${i + 1} language`}>
              <option value="">Language…</option>
              {langs.map((l) => <option key={l.value} value={l.value}>{l.label}</option>)}
            </select>
            <Icon name="chevronDown" size={16} className="select-wrap__chev" />
          </div>
          {withCharacter ? (
            <>
              <PeoplePicker single kind="character" ids={v.characterId ? [v.characterId] : []} label={`Voice actor ${i + 1} character`}
                onChange={([id = null]) => update(i, { characterId: id })} />
              <VoiceActorSuggest
                rowIndex={i + 1}
                characterId={v.characterId || null}
                onPick={(o) => update(i, { name: { en: o.label, ja: o.ja } })}
              />
            </>
          ) : (
            <input type="text" placeholder="Version (e.g. 1979 anime)" value={v.version ?? ''} onChange={(e) => update(i, { version: e.target.value || null })} aria-label={`Voice actor ${i + 1} version`} />
          )}
          <button type="button" className="btn btn--ghost btn--danger" onClick={() => remove(i)} aria-label={`Remove voice actor ${i + 1}`}><Icon name="trash" size={15} /></button>
        </div>
      ))}
      <div className="btn-row"><button type="button" className="btn btn--ghost btn--sm" onClick={add}><Icon name="plus" size={15} /> Add a voice actor</button></div>
    </div>
  );
}

/** Screenshots: repeatable { url, alt } rows, in display order. */
export function ScreenshotRows({ value = [], onChange }) {
  // Uploads finish one by one, so each is added to the list as it is by then.
  const latest = useRef(value);
  latest.current = value;
  const addUploaded = (url) => { latest.current = [...latest.current, { url, alt: null }]; onChange(latest.current); };
  const update = (i, patch) => onChange(value.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  const remove = (i) => onChange(value.filter((_, j) => j !== i));
  const move = (i, dir) => {
    const next = [...value];
    const j = i + dir;
    if (j < 0 || j >= next.length) return;
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  };
  const add = () => onChange([...value, { url: '', alt: null }]);
  return (
    <div className="field span-2">
      <label>Screenshots <span className="field__opt">(shown on the entry page as a gallery)</span></label>
      {value.map((s, i) => (
        <div key={i} className="repeat-row">
          <input type="url" placeholder="https://…/screenshot.png" value={s.url ?? ''} onChange={(e) => update(i, { url: e.target.value || null })} aria-label={`Screenshot ${i + 1} URL`} />
          <input type="text" placeholder="Alt text: what it shows" value={s.alt ?? ''} onChange={(e) => update(i, { alt: e.target.value || null })} aria-label={`Screenshot ${i + 1} alt text`} />
          <button type="button" className="btn btn--ghost btn--sm" onClick={() => move(i, -1)} disabled={i === 0} aria-label={`Move screenshot ${i + 1} up`}><Icon name="chevronDown" size={15} className="is-flipped" /></button>
          <button type="button" className="btn btn--ghost btn--sm" onClick={() => move(i, 1)} disabled={i === value.length - 1} aria-label={`Move screenshot ${i + 1} down`}><Icon name="chevronDown" size={15} /></button>
          <button type="button" className="btn btn--ghost btn--danger" onClick={() => remove(i)} aria-label={`Remove screenshot ${i + 1}`}><Icon name="trash" size={15} /></button>
        </div>
      ))}
      <div className="btn-row"><button type="button" className="btn btn--ghost btn--sm" onClick={add}><Icon name="plus" size={15} /> Add a screenshot</button><UploadButton multiple label="Upload screenshots" onUploaded={addUploaded} /></div>
    </div>
  );
}

const subtitleKind = (subtitles) => {
  if (subtitles && typeof subtitles === 'object') return subtitles.has === false ? 'none' : subtitles.type ?? 'yes';
  return subtitles === true ? 'yes' : subtitles || 'none';
};

/** Changes the kind of subtitles without losing the languages typed in already. */
const withSubtitleKind = (subtitles, kind) => {
  if (kind === 'none') return 'none';
  if (subtitles && typeof subtitles === 'object') return { ...subtitles, has: true, type: kind === 'yes' ? null : kind };
  return kind === 'yes' ? true : kind;
};

/** Viewing sources: repeatable rows with dropdowns for type and subtitles. */
export function SourceRows({ sources, onChange }) {
  const update = (i, patch) => onChange(sources.map((s, j) => (j === i ? { ...s, ...patch } : s)));
  const remove = (i) => onChange(sources.filter((_, j) => j !== i));
  const add = () => onChange([...sources, { type: 'direct', data: '', label: null, language: null, subtitles: 'none', quality: null, notes: null }]);
  const langs = languageOptions();
  return (
    <div className="field span-2">
      <label>Viewing sources <span className="field__opt">(shown on the entry page; leave empty for none)</span></label>
      {sources.map((s, i) => (
        <div key={i} className="submission" style={{ padding: '0.8rem' }}>
          <div className="submission__fields">
            <div className="row"><dt>Type</dt><dd>
              <div className="select-wrap">
                <select value={s.type ?? ''} onChange={(e) => update(i, { type: e.target.value || null })}>
                  <option value="">auto</option><option value="direct">direct</option>
                  <option value="embed">embed</option><option value="youtube">youtube</option>
                </select>
                <Icon name="chevronDown" size={16} className="select-wrap__chev" />
              </div>
            </dd></div>
            <div className="row"><dt>URL / iframe</dt><dd>
              <VideoLinkInput value={s.data} placeholder="Paste a video link or embed code" aria-label={`Source ${i + 1} link`}
                onChange={(data) => update(i, { data })}
                onFound={({ type, data, site }) => update(i, { type, data, ...(s.label || !site ? {} : { label: site }) })} />
            </dd></div>
            <div className="row"><dt>Label</dt><dd><input type="text" value={s.label ?? ''} onChange={(e) => update(i, { label: e.target.value || null })} /></dd></div>
            <div className="row"><dt>Audio language</dt><dd>
              <div className="select-wrap">
                <select value={s.language ?? ''} onChange={(e) => update(i, { language: e.target.value || null })}>
                  <option value="">Choose…</option>
                  {langs.map((l) => <option key={l.value} value={l.value}>{l.label}</option>)}
                </select>
                <Icon name="chevronDown" size={16} className="select-wrap__chev" />
              </div>
            </dd></div>
            <div className="row"><dt>Subtitles</dt><dd>
              <div className="select-wrap">
                <select value={subtitleKind(s.subtitles)}
                  onChange={(e) => update(i, { subtitles: withSubtitleKind(s.subtitles, e.target.value) })}>
                  <option value="none">none</option><option value="hard">hard sub</option>
                  <option value="soft">soft sub</option><option value="yes">yes (unknown)</option>
                </select>
                <Icon name="chevronDown" size={16} className="select-wrap__chev" />
              </div>
            </dd></div>
            <div className="row"><dt>Subtitle languages</dt><dd>
              <input type="text" value={Array.isArray(s.subtitles?.languages) ? s.subtitles.languages.join(', ') : ''}
                onChange={(e) => {
                  const langsList = e.target.value ? e.target.value.split(',').map((x) => x.trim()).filter(Boolean) : [];
                  const base = typeof s.subtitles === 'object' && s.subtitles ? s.subtitles : { has: true, type: null, languages: [] };
                  update(i, { subtitles: { ...base, has: base.has ?? true, languages: langsList } });
                }} />
            </dd></div>
            <div className="row"><dt>Quality</dt><dd><input type="text" value={s.quality ?? ''} onChange={(e) => update(i, { quality: e.target.value || null })} /></dd></div>
            <div className="row"><dt>Notes</dt><dd><input type="text" value={s.notes ?? ''} onChange={(e) => update(i, { notes: e.target.value || null })} /></dd></div>
          </div>
          <div className="btn-row"><button type="button" className="btn btn--ghost btn--danger btn--sm" onClick={() => remove(i)}>Remove source</button></div>
        </div>
      ))}
      <div className="btn-row"><button type="button" className="btn btn--ghost btn--sm" onClick={add}><Icon name="plus" size={15} /> Add a source</button></div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// The structured grid itself
// ---------------------------------------------------------------------------

/** A blank story segment with the complete schema-4 shape. */
export function blankSegment(entityId, position) {
  return {
    id: `${entityId}-${String(position).padStart(2, '0')}`,
    segmentNumber: position,
    title: { en: '', ja: null },
    alternateTitles: [],
    summary: null,
    description: null,
    image: { url: null, alt: null },
    screenshots: [],
    characters: [],
    gadgets: [],
    voiceActors: [],
    durationMinutes: null,
  };
}

/** Next free two-digit segment suffix, so ids are never reused or colliding. */
export function nextSegmentSuffix(segments) {
  const used = new Set((segments ?? []).map((s) => Number(String(s.id ?? '').split('-').pop())).filter(Number.isFinite));
  let n = 1;
  while (used.has(n)) n += 1;
  return String(n).padStart(2, '0');
}

/** One expandable per-segment editor with its own complete set of story fields. */
export function SegmentEditor({ draft, index, total, setField, min = 1, open = index === 0 }) {
  const seg = draft.segments[index];
  const removeSegment = (i) => {
    if ((draft.segments?.length ?? 0) <= min) return;
    setField('segments', (draft.segments ?? []).filter((_, j) => j !== i).map((s, j) => ({ ...s, segmentNumber: j + 1 })));
  };
  const moveSegment = (i, dir) => {
    const j = i + dir;
    if (j < 0 || j >= (draft.segments?.length ?? 0)) return;
    const next = [...draft.segments];
    [next[i], next[j]] = [next[j], next[i]];
    // Display order travels with the array; stable ids do not move.
    setField('segments', next.map((s, k) => ({ ...s, segmentNumber: k + 1 })));
  };
  const segTitle = seg.title?.en || seg.title?.ja || `Segment ${index + 1}`;

  return (
    <details className="segment-editor" open={open}>
      <summary className="segment-editor__head">
        <span className="segment-editor__number mono">Segment {index + 1}</span>
        <span className="segment-editor__title">{segTitle}</span>
        <span className="segment-editor__tools" onClick={(e) => e.preventDefault()}>
          <button type="button" className="btn btn--ghost btn--sm" disabled={index === 0}
            aria-label={`Move segment ${index + 1} up`} onClick={() => moveSegment(index, -1)}>
            <Icon name="chevronDown" size={14} className="is-flipped" />
          </button>
          <button type="button" className="btn btn--ghost btn--sm" disabled={index === total - 1}
            aria-label={`Move segment ${index + 1} down`} onClick={() => moveSegment(index, 1)}>
            <Icon name="chevronDown" size={14} />
          </button>
          <button type="button" className="btn btn--ghost btn--sm btn--danger" disabled={total <= min}
            title={total <= min ? 'An episode always keeps at least one segment' : `Remove segment ${index + 1}`}
            aria-label={`Remove segment ${index + 1}`} onClick={() => removeSegment(index)}>
            <Icon name="trash" size={14} />
          </button>
        </span>
      </summary>
      <div className="segment-editor__body">
        <RecordField label={`Segment ${index + 1} English title`} value={seg.title?.en} onChange={(v) => setField(`segments.${index}.title.en`, v ?? '')} optional={false} />
        <RecordField label={`Segment ${index + 1} Japanese title`} value={seg.title?.ja} onChange={(v) => setField(`segments.${index}.title.ja`, v)} />
        <CommaField label="Alternate titles" value={seg.alternateTitles} onChange={(list) => setField(`segments.${index}.alternateTitles`, list)} />
        <RecordField label="Synopsis" multiline rows={4} value={seg.summary} onChange={(v) => setField(`segments.${index}.summary`, v)} />
        <RecordField label="Description (longer, optional)" multiline rows={4} value={seg.description} onChange={(v) => setField(`segments.${index}.description`, v)} />
        <RecordField label="Runtime (minutes)" value={seg.durationMinutes} onChange={(v) => setField(`segments.${index}.durationMinutes`, v ? Number(v) : null)} />
        <RecordField upload label="Segment artwork URL" value={seg.image?.url} onChange={(v) => setField(`segments.${index}.image.url`, v)} />
        <RecordField label="Artwork alt text" value={seg.image?.alt} onChange={(v) => setField(`segments.${index}.image.alt`, v)} />
        <IdListField label="Characters in this segment" ids={seg.characters ?? []} onChange={(list) => setField(`segments.${index}.characters`, list)} kind="character" />
        <IdListField label="Gadgets in this segment" ids={seg.gadgets ?? []} onChange={(list) => setField(`segments.${index}.gadgets`, list)} kind="gadget" />
        <VoiceActorRows value={seg.voiceActors ?? []} onChange={(list) => setField(`segments.${index}.voiceActors`, list)} withCharacter />
        <ScreenshotRows value={seg.screenshots ?? []} onChange={(list) => setField(`segments.${index}.screenshots`, list)} />
      </div>
    </details>
  );
}

/**
 * Renders the structured editing grid for a draft record. The parent owns
 * `draft` and the setField(path, value) deep-path setter; this component is
 * purely presentational so staff and member flows behave identically.
 * Episodes separate broadcast-level fields from per-segment story fields.
 */
export default function RecordEditor({ entityType, draft, setField }) {
  if (!draft) return null;
  const langs = languageOptions();

  if (entityType === 'episode') {
    const segments = draft.segments ?? [];
    return (
      <div className="contribution-form__grid">
        <h3 className="section-heading span-2">Broadcast information <span className="muted small">(shared by every segment)</span></h3>
        <RecordField label="Episode name" placeholder="e.g. Episode 4" value={draft.title?.en} onChange={(v) => setField('title.en', v ?? '')}
          help="The broadcast's name. The stories themselves are named on their segments." />
        <RecordField label="Episode name (Japanese)" value={draft.title?.ja} onChange={(v) => setField('title.ja', v)} />
        <RecordField label="Broadcast date" placeholder="YYYY, YYYY-MM or YYYY-MM-DD" value={draft.release?.date} onChange={(v) => setField('release.date', v)} />
        <RecordField label="Date precision" value={draft.release?.precision} onChange={(v) => setField('release.precision', v)}
          options={[{ value: 'day', label: 'Exact day' }, { value: 'month', label: 'Month only' }, { value: 'year', label: 'Year only' }]}
          help="Used when the full date is not known." />
        <RecordField label="Original language" value={draft.originalLanguage} onChange={(v) => setField('originalLanguage', v)} options={langs} />
        <RecordField label="Region" placeholder="e.g. Japan" value={draft.release?.region} onChange={(v) => setField('release.region', v)} />
        {draft.seriesId === 'anime-1973' ? (
          <RecordField label="Preservation" value={draft.preservation} onChange={(v) => setField('preservation', v)}
            options={PRESERVATION_STATUSES.map((s) => ({ value: s.id, label: s.label }))} help="How much of this broadcast still exists." />
        ) : null}
        <SourceRows sources={draft.sources ?? []} onChange={(list) => setField('sources', list)} />

        <h3 className="section-heading span-2">Segments <span className="muted small">({segments.length}; each holds one story)</span></h3>
        <div className="span-2 segment-list">
          {segments.map((seg, i) => (
            <SegmentEditor key={seg.id ?? i} draft={draft} index={i} total={segments.length} setField={setField} />
          ))}
          <div className="btn-row">
            <button type="button" className="btn btn--ghost" onClick={() => {
              const added = { ...blankSegment(draft.id, segments.length + 1), id: `${draft.id}-${nextSegmentSuffix(segments)}` };
              setField('segments', [...segments, added].map((s, i) => ({ ...s, segmentNumber: i + 1 })));
            }}>
              <Icon name="plus" size={15} /> Add Segment
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (entityType === 'movie') {
    return (
      <div className="contribution-form__grid">
        <RecordField label="English title" value={draft.title?.en} onChange={(v) => setField('title.en', v ?? '')} optional={false} />
        <RecordField label="Japanese title" value={draft.title?.ja} onChange={(v) => setField('title.ja', v)} />
        <CommaField label="Alternate titles" value={draft.alternateTitles} onChange={(list) => setField('alternateTitles', list)} />
        <RecordField label="Release date" placeholder="YYYY, YYYY-MM or YYYY-MM-DD" value={draft.release?.date} onChange={(v) => setField('release.date', v)} />
        <RecordField label="Date precision" value={draft.release?.precision} onChange={(v) => setField('release.precision', v)}
          options={[{ value: 'day', label: 'Exact day' }, { value: 'month', label: 'Month only' }, { value: 'year', label: 'Year only' }]}
          help="Used when the full date is not known." />
        <RecordField label="Original language" value={draft.originalLanguage} onChange={(v) => setField('originalLanguage', v)} options={langs} />
        <RecordField label="Region" placeholder="e.g. Japan" value={draft.release?.region} onChange={(v) => setField('release.region', v)} />
        <RecordField label="Summary" multiline rows={4} value={draft.summary} onChange={(v) => setField('summary', v)} />
        <RecordField label="Runtime (minutes)" value={draft.durationMinutes} onChange={(v) => setField('durationMinutes', v ? Number(v) : null)} />
        <RecordField label="Director (English)" value={draft.director?.en} onChange={(v) => setField('director.en', v)} />
        <RecordField label="Director (Japanese)" value={draft.director?.ja} onChange={(v) => setField('director.ja', v)} />
        <RecordField upload label="Main image URL" value={draft.image?.url} onChange={(v) => setField('image.url', v)} />
        <RecordField label="Image alt text" value={draft.image?.alt} onChange={(v) => setField('image.alt', v)} />
        <IdListField label="Characters in this entry" ids={draft.characters ?? []} onChange={(list) => setField('characters', list)} kind="character" />
        <IdListField label="Gadgets in this entry" ids={draft.gadgets ?? []} onChange={(list) => setField('gadgets', list)} kind="gadget" />
        <VoiceActorRows value={draft.voiceActors ?? []} onChange={(list) => setField('voiceActors', list)} withCharacter />
        <ScreenshotRows value={draft.screenshots ?? []} onChange={(list) => setField('screenshots', list)} />
        <SourceRows sources={draft.sources ?? []} onChange={(list) => setField('sources', list)} />
      </div>
    );
  }

  // characters and gadgets
  return (
    <div className="contribution-form__grid">
      <RecordField label="English name" value={draft.name?.en} onChange={(v) => setField('name.en', v ?? '')} optional={false} />
      <RecordField label="Japanese name" value={draft.name?.ja} onChange={(v) => setField('name.ja', v)} />
      <CommaField label="Aliases" value={draft.aliases} onChange={(list) => setField('aliases', list)} />
      {entityType === 'character'
        ? <RecordField label="Category" value={draft.category} onChange={(v) => setField('category', v)} options={categoryOptions()} />
        : <RecordField label="How it works" multiline value={draft.howItWorks} onChange={(v) => setField('howItWorks', v)} />}
      <RecordField label="Description" multiline rows={5} value={draft.description} onChange={(v) => setField('description', v)} optional={false} />
      <RecordField upload label="Image URL" value={draft.image?.url} onChange={(v) => setField('image.url', v)} />
      <RecordField label="Image alt text" value={draft.image?.alt} onChange={(v) => setField('image.alt', v)} />
      <RecordField label="First appearance (entry ID)" placeholder="e.g. anime-1979-0004" value={draft.firstAppearance?.entryId}
        onChange={(v) => setField('firstAppearance', { entryId: v, note: draft.firstAppearance?.note ?? null })} />
      <RecordField label="First appearance (note)" placeholder="e.g. Manga, January 1970" value={draft.firstAppearance?.note}
        onChange={(v) => setField('firstAppearance', { entryId: draft.firstAppearance?.entryId ?? null, note: v })} />
      {entityType === 'character'
        ? <VoiceActorRows value={draft.voiceActors ?? []} onChange={(list) => setField('voiceActors', list)} />
        : null}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Record lookup + blank record builders (used by staff editor and dialogs)
// ---------------------------------------------------------------------------

export function findEntity(entityType, entityId) {
  // The editor MUST edit the raw record file, not the merged catalogue entry:
  // the server compares the submitted baseRecord against the file on GitHub,
  // and any derived field (path, kind, forced arrays, normalized sources)
  // would make every edit fail with "changed since it was loaded".
  if (entityType === 'character') return getCharacters().find((c) => c.id === entityId) ?? null;
  if (entityType === 'gadget') return getGadgets().find((g) => g.id === entityId) ?? null;
  return getRawEntry(entityId);
}

export function buildNewRecord(entityType, entityId) {
  if (entityType === 'character') {
    return { id: entityId, name: { en: '', ja: null }, aliases: [], description: null, category: 'main',
      image: { url: null, alt: null }, voiceActors: [], firstAppearance: { entryId: null, note: null } };
  }
  if (entityType === 'gadget') {
    return { id: entityId, name: { en: '', ja: null }, aliases: [], description: null,
      image: { url: null, alt: null }, firstAppearance: { entryId: null, note: null }, howItWorks: null };
  }
  const isMovie = entityType === 'movie';
  const number = isMovie ? Number(entityId.replace(/^movie-/, '')) : Number(entityId.split('-').pop());
  const seriesId = isMovie ? 'movies' : entityId.split('-').slice(0, 2).join('-');
  if (isMovie) {
    return {
      schemaVersion: 3, id: entityId, type: 'movie', seriesId, number,
      title: { en: '', ja: null }, alternateTitles: [], originalLanguage: 'ja',
      release: { date: null, precision: null, region: null }, summary: null,
      image: { url: null, alt: null }, screenshots: [], characters: [], gadgets: [], voiceActors: [],
      sources: [], durationMinutes: null, director: { en: null, ja: null },
    };
  }
  // Schema 4: a new episode starts as a broadcast with exactly one segment.
  // `title` is the broadcast name ("Episode N"); segment titles name stories.
  return {
    schemaVersion: 4, id: entityId, type: 'episode', seriesId, number,
    title: { en: `Episode ${number}`, ja: null },
    originalLanguage: 'ja',
    release: { date: null, precision: null, region: null },
    sources: [],
    segments: [blankSegment(entityId, 1)],
  };
}
