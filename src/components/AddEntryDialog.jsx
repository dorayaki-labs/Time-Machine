// "Suggest a new …": the record editor for an entry that does not exist yet,
// sent to the review queue. The server refuses anything already in the archive,
// so this can only ever add.
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from './Icon.jsx';
import DraftNotice from './DraftNotice.jsx';
import Popup from './Popup.jsx';
import { RecordPreview } from './ContributePreview.jsx';
import RecordEditor, { buildNewRecord } from './RecordEditor.jsx';
import { useAuth } from '@/hooks/useAuth.jsx';
import useAutosave from '@/hooks/useAutosave.js';
import { readDraft } from '@/lib/drafts.js';
import { displayTitle } from '@/lib/catalog.js';
import { entryPath } from '@/lib/activity.js';
import { submitArchiveEdit } from '@/lib/staffApi.js';
import { NOUNS, alreadyThere, entryIdFor, finished, isNumber, nextNumber, numbered, renumber, seriesLabel, stillNeeded } from '@/lib/newEntries.js';

function blank(entityType, seriesId, query) {
  if (!numbered(entityType)) {
    const record = buildNewRecord(entityType, `${entityType === 'character' ? 'char' : 'gadget'}-new`);
    // Japanese typed into the search is the Japanese name.
    if (query) record.name[/[\u3040-\u30ff\u4e00-\u9fff]/.test(query) ? 'ja' : 'en'] = query;
    return entityType === 'character' ? { ...record, category: null } : record;
  }
  const asked = /^#?\d+$/.test(query) ? Number(query.replace('#', '')) : null;
  const record = buildNewRecord(entityType, entryIdFor(seriesId, isNumber(asked) ? asked : nextNumber(seriesId)));
  if (query && asked === null) (entityType === 'movie' ? record : record.segments[0]).title.en = query;
  return record;
}

export default function AddEntryDialog({ entityType, seriesId, query = '', onAnother, onClose }) {
  const { user, ready, backendConfigured, signIn } = useAuth();
  const noun = NOUNS[entityType];
  const draftKey = `new:${seriesId ?? entityType}${query ? `:${query.toLowerCase()}` : ''}`;
  const [start] = useState(() => blank(entityType, seriesId, query));
  const [saved] = useState(() => readDraft(draftKey));
  const [draft, setDraft] = useState(() => saved?.record ?? start);
  const [number, setNumber] = useState(() => String((saved?.record ?? start).number ?? ''));
  const [note, setNote] = useState(saved?.note ?? '');
  const [restored, setRestored] = useState(saved ? { at: saved.at, clashes: [] } : null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [done, setDone] = useState(null);

  const setField = (path, value) => setDraft((d) => {
    const next = structuredClone(d);
    const parts = path.split('.');
    let node = next;
    for (let i = 0; i < parts.length - 1; i += 1) node = node[parts[i]] ??= {};
    node[parts[parts.length - 1]] = value;
    return next;
  });
  const changeNumber = (text) => {
    setNumber(text);
    if (isNumber(Number(text))) setDraft((d) => renumber(d, seriesId, Number(text)));
  };

  const changed = useMemo(() => JSON.stringify(draft) !== JSON.stringify(start) || Boolean(note.trim()), [draft, start, note]);
  const forget = useAutosave(draftKey, useMemo(() => (changed ? { base: null, record: draft, note } : null), [changed, draft, note]));

  const twin = useMemo(() => alreadyThere(entityType, seriesId, draft), [entityType, seriesId, draft]);
  const needed = numbered(entityType) && !isNumber(Number(number)) ? 'a number from 1 to 9999' : stillNeeded(entityType, draft);

  const submit = async () => {
    setBusy(true); setError(null);
    try {
      const record = finished(entityType, draft);
      const res = await submitArchiveEdit({ mode: 'create', entityType, entityId: record.id, record, note: note.trim() || null });
      forget();
      setDone(res);
    } catch (err) {
      setError(err.message);
    } finally { setBusy(false); }
  };

  const editing = backendConfigured && ready && user && !done;
  const shown = numbered(entityType) || draft.name?.en || draft.name?.ja ? draft : { ...draft, name: { en: `Your ${noun}`, ja: null } };
  const twinName = twin ? (twin.name?.en ?? twin.name?.ja ?? displayTitle(twin)) : null;

  return (
    <Popup
      icon="plus"
      title={<>Suggest a new {noun}{entityType === 'episode' ? <span className="muted"> · {seriesLabel(seriesId)}</span> : null}</>}
      dirty={Boolean(editing) && changed}
      onDiscard={forget}
      onClose={onClose}
      preview={editing ? <RecordPreview entityType={entityType} id={draft.id} record={shown} /> : null}
    >
      {(close, tryClose) => (
        !backendConfigured ? (
          <p className="notice">The contribution backend is not connected, so suggestions cannot be sent.</p>
        ) : done ? (
          <div className="submission-result" role="status">
            <span className="submission-result__icon"><Icon name="check" size={24} /></span>
            <h4>Sent for review as #{done.number}</h4>
            <p>
              Once a checker accepts it, your {noun} appears in the archive with your name on it.
              Track it in <Link to="/account">My contributions</Link>.
            </p>
            <div className="btn-row">
              <button type="button" className="btn btn--primary" onClick={onAnother}><Icon name="plus" size={16} /> Add another {noun}</button>
              <button type="button" className="btn btn--ghost" onClick={close}>Done</button>
            </div>
          </div>
        ) : !ready ? (
          <p className="muted small">Checking your session…</p>
        ) : !user ? (
          <div className="submission-result submission-result--gate" role="note">
            <span className="submission-result__icon"><Icon name="user" size={24} /></span>
            <h4>Sign in to add a {noun}</h4>
            <p>Suggestions are tied to a Discord account so we can credit you. Browsing stays open to everyone.</p>
            <div className="btn-row"><button type="button" className="btn btn--primary" onClick={signIn}><Icon name="user" size={16} /> Sign in with Discord</button></div>
          </div>
        ) : (
          <div className="archive-popup">
            <div>
              <DraftNotice restored={restored} onStartOver={() => { setDraft(start); setNumber(String(start.number ?? '')); setNote(''); setRestored(null); }} />
              <p className="submission__meta">Fill in what you know, the rest can be added later. A checker looks at it before it goes into the archive.</p>
              {numbered(entityType) ? (
                <div className="field add-entry__number">
                  <label htmlFor="add-entry-number">{entityType === 'movie' ? 'Movie' : 'Episode'} number <span className="field__req" aria-hidden="true"> *</span></label>
                  <input id="add-entry-number" type="number" min="1" max="9999" value={number} onChange={(e) => changeNumber(e.target.value)} />
                </div>
              ) : null}
              {twin ? (
                <p className="notice notice--warn" role="alert">
                  <strong>{twinName}</strong>{numbered(entityType) ? ` (number ${twin.number})` : ''} is already in the archive.{' '}
                  <Link to={entryPath(twin.id) ?? '/'}>Open it</Link> to improve it instead.
                </p>
              ) : null}
              <RecordEditor entityType={entityType} draft={draft} setField={setField} />
              <div className="field" style={{ marginTop: '1rem' }}>
                <label htmlFor="add-entry-note">Where did you find this? <span className="field__opt">(optional)</span></label>
                <textarea id="add-entry-note" rows={2} maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. a link, or the manga chapter" />
                <p className="field__help">Only for the checkers. A source helps them accept it sooner.</p>
              </div>
              {error ? <p className="notice notice--error" role="alert">{error}</p> : null}
            </div>
            <div className="submission__actions">
              <button type="button" className="btn btn--primary" disabled={busy || Boolean(needed) || Boolean(twin)} onClick={submit}>
                {busy ? 'Sending…' : 'Send for review'}
              </button>
              <button type="button" className="btn btn--ghost" onClick={tryClose}>Cancel</button>
              {needed ? <span className="muted small">Still needs {needed}.</span> : null}
            </div>
          </div>
        )
      )}
    </Popup>
  );
}
