// The staff archive editor: edits, creates and deletes record files, and builds
// the patch when accepting a contribution. Every rule is enforced again
// server-side.
import { useEffect, useMemo, useState } from 'react';
import Icon from './Icon.jsx';
import ChangesTable from './ChangesTable.jsx';
import DraftNotice from './DraftNotice.jsx';
import RecordEditor, { findEntity, buildNewRecord } from './RecordEditor.jsx';
import { useAuth, isAdmin } from '@/hooks/useAuth.jsx';
import useAutosave from '@/hooks/useAutosave.js';
import { reviewContribution, directEditArchive } from '@/lib/staffApi.js';
import { deepDiff } from '@/lib/diff.js';
import { mergeEdit, readDraft } from '@/lib/drafts.js';
import { getCharacters, getGadgets, getAllEntries, whenFresh } from '@/lib/catalog.js';

const ENTITY_OPTIONS = [
  { value: 'episode', label: 'Episode' },
  { value: 'movie', label: 'Movie' },
  { value: 'character', label: 'Character' },
  { value: 'gadget', label: 'Gadget' },
];

/** Chooses a record to edit, or the id of a new one. */
export function RecordPicker({ canCreate, onPick }) {
  const [entityType, setEntityType] = useState('episode');
  const [entityId, setEntityId] = useState('');
  const [error, setError] = useState(null);
  const id = entityId.trim();
  const exists = Boolean(id) && Boolean(findEntity(entityType, id));
  const pick = (fresh) => {
    if (fresh && exists) { setError(`"${id}" already exists. Load it to edit it instead.`); return; }
    if (!fresh && !exists) {
      setError(canCreate ? `"${id}" is not in the archive yet. Press New record to create it.`
        : `"${id}" was not found in the archive. To propose a new entry, use the contribution forms instead.`);
      return;
    }
    setError(null);
    onPick({ entityType, entityId: id });
  };
  const ids = entityType === 'character' ? getCharacters() : entityType === 'gadget' ? getGadgets()
    : getAllEntries().filter((e) => (entityType === 'movie') === (e.kind === 'movie'));
  return (
    <form onSubmit={(e) => { e.preventDefault(); if (id) pick(false); }}>
      <div className="filter-row">
        <select value={entityType} onChange={(e) => setEntityType(e.target.value)} aria-label="Entity type">
          {ENTITY_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
        <input type="text" list="entity-ids" placeholder="e.g. anime-1979-0001, movie-0001, char-doraemon" value={entityId}
          onChange={(e) => { setEntityId(e.target.value); setError(null); }} aria-label="Entity id" style={{ minWidth: '260px' }} />
        <datalist id="entity-ids">{ids.map((r) => <option key={r.id} value={r.id} />)}</datalist>
        <button type="submit" className="btn btn--primary" disabled={!id}>Load record</button>
        {canCreate ? (
          <button type="button" className="btn btn--ghost" disabled={!id} title="Build a fresh record with this id (admins and the owner)" onClick={() => pick(true)}>
            <Icon name="plus" size={14} /> New record…
          </button>
        ) : null}
      </div>
      {error ? <p className="notice notice--error" role="alert">{error}</p> : null}
      {canCreate ? (
        <p className="muted small" style={{ margin: '0.4rem 0 0' }}>
          Enter an id that does not exist yet and press <strong>New record…</strong> to create it.
          Admins and the owner can create and delete archive entries directly.
        </p>
      ) : null}
    </form>
  );
}

/**
 * Edits one record file. Inline on the staff page while accepting a
 * contribution, or in a pop-up (`popup`), which gets `onState` to show a live
 * preview and to guard unsaved work.
 */
export default function ArchiveEditor({ contribution, preset, popup = false, onState = null, onApplied, onCancel }) {
  // When opened from a contribution: entityId/type preset and "commit" is the
  // accept action; otherwise it is a direct edit. Deep links from detail
  // pages arrive through `preset` and load their record immediately.
  const { profile } = useAuth();
  // Creating or deleting archive files rewrites the repository structure,
  // admins and the owner. Everyone else can propose edits (review) or make
  // direct edits to existing records.
  const canCreate = isAdmin(profile);
  const canDeleteEntry = canCreate;
  const [entityType, setEntityType] = useState(contribution?.entityType ?? preset?.entityType ?? 'episode');
  const [entityId, setEntityId] = useState(contribution?.entityId ?? preset?.entityId ?? '');
  const [deleting, setDeleting] = useState(false);
  const [confirmText, setConfirmText] = useState('');
  const [base, setBase] = useState(null);
  const [draft, setDraft] = useState(null);
  const [rawJson, setRawJson] = useState('');
  const [showRaw, setShowRaw] = useState(false);
  const [reviewNotes, setReviewNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const [start, setStart] = useState(null); // what the record looked like before any edit
  const [restored, setRestored] = useState(null); // { at, clashes } when an unfinished edit came back
  const keyFor = (type, id) => (contribution ? `review:${contribution.id}` : `${type}:${id}`);

  /** Opens a record, with the unfinished edit someone left on it if there is one. */
  const open = (type, id, from, fresh) => {
    const saved = readDraft(keyFor(type, id));
    // A draft of a new record is no use once the record exists, and the other way round.
    const usable = saved && Boolean(saved.base) === Boolean(from) ? saved : null;
    const merged = !usable ? null : from ? mergeEdit(usable.base, usable.record, from) : { record: usable.record, clashes: [] };
    setBase(from ? structuredClone(from) : null);
    setStart(structuredClone(fresh));
    setDraft(structuredClone(merged?.record ?? fresh));
    setRawJson(JSON.stringify(merged?.record ?? fresh, null, 2));
    setReviewNotes(merged ? usable.note ?? '' : '');
    setRestored(merged ? { at: usable.at, clashes: merged.clashes } : null);
  };

  const loadEntity = (type, id) => {
    setError(null);
    setDeleting(false);
    setConfirmText('');
    const existing = findEntity(type, id);
    if (existing) {
      // Raw record file content, no derived fields to strip, so the committed
      // JSON matches the file schema and the server's baseRecord check passes.
      open(type, id, existing, existing);
    } else if (canCreate) {
      open(type, id, null, buildNewRecord(type, id));
    } else {
      setError(`"${id}" was not found in the archive. Creating new entries requires an admin or the owner. To propose a new entry, use the contribution forms instead.`);
    }
  };

  useEffect(() => {
    // Adjusting an archive-edit: open the member's proposed record (with the
    // version it was based on) so their exact changes are the starting point.
    if (contribution?.presetRecord) {
      open(contribution.entityType, contribution.entityId, contribution.presetBase ?? null, contribution.presetRecord);
      return undefined;
    }
    // From the newest version: the server refuses an edit of an older one.
    let active = true;
    whenFresh().then(() => {
      if (!active) return;
      if (contribution?.entityId) loadEntity(contribution.entityType, contribution.entityId);
      else if (preset?.entityId) loadEntity(preset.entityType, preset.entityId);
    });
    return () => { active = false; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const setField = (path, value) => setDraft((d) => {
    const next = structuredClone(d);
    const parts = path.split('.');
    let node = next;
    for (let i = 0; i < parts.length - 1; i++) node = node[parts[i]] ??= {};
    node[parts[parts.length - 1]] = value;
    return next;
  });

  const changes = useMemo(() => (base && draft ? deepDiff(base, draft) : []), [base, draft]);
  const canCommit = draft && entityId.trim();
  const edited = useMemo(() => Boolean(draft && start) && JSON.stringify(draft) !== JSON.stringify(start), [draft, start]);
  const unfinished = useMemo(() => {
    if (!draft || !start) return undefined;
    return edited || reviewNotes.trim() ? { base, record: draft, note: reviewNotes } : null;
  }, [base, draft, start, edited, reviewNotes]);
  const forget = useAutosave(keyFor(entityType, entityId.trim()), unfinished);
  useEffect(() => { onState?.({ draft, dirty: edited, deleting, forget }); }, [onState, draft, edited, deleting, forget]);

  const applied = (res) => { forget(); onApplied?.(res); };
  const noteMissing = !reviewNotes.trim();
  const commit = async () => {
    if (noteMissing) { setError('A review note is required. It is shown in the audit log and to the contributor.'); return; }
    setBusy(true); setError(null);
    try {
      if (deleting) {
        // Deleting an archive entry, admin/owner only, confirmed by typing
        // the entry id. The server enforces the role again.
        const patch = { entityType, entityId: entityId.trim(), mode: 'delete', ...(base ? { baseRecord: base } : {}) };
        const res = await directEditArchive({ patch, reviewNotes: reviewNotes || null });
        applied(res);
        return;
      }
      const record = showRaw ? JSON.parse(rawJson) : draft;
      const mode = base ? 'update' : 'create';
      if (mode === 'create' && !canCreate && !contribution) {
        setError('Only admins and the owner can create new archive entries. Use the contribution forms to propose one.');
        return;
      }
      const patch = { entityType, entityId: entityId.trim(), mode, record, ...(base ? { baseRecord: base } : {}) };
      if (contribution) {
        const res = await reviewContribution({
          action: 'accept', contributionId: contribution.id, proposedPatch: patch, reviewNotes: reviewNotes || null,
        });
        applied(res);
      } else {
        const res = await directEditArchive({ patch, reviewNotes: reviewNotes || null });
        applied(res);
      }
    } catch (err) {
      setError(err.message);
    } finally { setBusy(false); }
  };

  return (
    <div className={popup ? 'archive-popup' : 'submission'}>
      {popup ? null : (
        <div className="submission__head">
          <h3 className="submission__title">{contribution ? `Apply to the archive & accept #${contribution.number}` : 'Archive editor'}</h3>
          <button type="button" className="btn btn--ghost" onClick={onCancel}>Close</button>
        </div>
      )}

      {!draft ? (
        <>
          {error ? <p className="notice notice--error" role="alert">{error}</p> : null}
          {popup ? null : <RecordPicker canCreate={canCreate} onPick={(pick) => { setEntityType(pick.entityType); setEntityId(pick.entityId); loadEntity(pick.entityType, pick.entityId); }} />}
        </>
      ) : (
        <>
          <p className="submission__meta">
            {deleting ? 'Deleting' : 'Editing'} <strong className="mono">{entityType} {entityId}</strong>
            {base || deleting ? '' : ' (new record)'}
            {popup ? null : <button type="button" className="btn btn--ghost" style={{ marginLeft: '0.8rem' }} onClick={() => { setDraft(null); setStart(null); setBase(null); setDeleting(false); }}>Choose another record</button>}
          </p>

          {deleting ? (
            <div className="notice notice--warn" style={{ maxWidth: '70ch' }}>
              <p style={{ marginTop: 0 }}>
                <strong>This removes {entityType} {entityId} from the archive</strong>. The record
                file (and its index listing, if any) is deleted from the repository and the entry
                disappears from the site. The audit log keeps a record of the deletion.
              </p>
              <div className="field">
                <label>Type <span className="mono">{entityId}</span> to confirm</label>
                <input type="text" value={confirmText} onChange={(e) => setConfirmText(e.target.value)} placeholder={entityId} />
              </div>
              {base ? <p className="muted small">A snapshot of the record is kept in this editor until you close it. If the deletion was a mistake, re-create the entry from it.</p> : null}
            </div>
          ) : (
            <>
              <div className="btn-row" style={{ margin: '0.6rem 0' }}>
                <button type="button" className={`btn btn--ghost${showRaw ? ' is-active' : ''}`} onClick={() => { setShowRaw((v) => !v); setRawJson(JSON.stringify(draft, null, 2)); }}>
                  {showRaw ? 'Structured editor' : 'Raw JSON editor'}
                </button>
              </div>

              <DraftNotice restored={restored} onStartOver={() => { setDraft(structuredClone(start)); setRawJson(JSON.stringify(start, null, 2)); setReviewNotes(''); setRestored(null); }} />

              {showRaw ? (
                <div className="field">
                  <label>Raw JSON <span className="field__opt">(advanced: malformed JSON cannot be saved)</span></label>
                  <textarea rows={18} className="mono" value={rawJson} onChange={(e) => { setRawJson(e.target.value); }} spellCheck={false} />
                  <button type="button" className="btn btn--ghost" style={{ marginTop: '0.5rem' }} onClick={() => { try { setDraft(JSON.parse(rawJson)); setError(null); } catch (err) { setError(`Invalid JSON: ${err.message}`); } }}>Apply JSON to the draft</button>
                </div>
              ) : (
                <RecordEditor entityType={entityType} draft={draft} setField={setField} />
              )}

              <h4 className="section-heading" style={{ marginTop: '1.4rem' }}>Preview of changes</h4>
              {base ? (changes.length ? <ChangesTable changes={changes} /> : <p className="muted small">No changes yet.</p>)
                : <p className="muted small">New record: the whole entry will be created.</p>}
            </>
          )}

          <div className="field" style={{ marginTop: '1rem' }}>
            <label htmlFor="archive-editor-note">Review note <span className="field__req" aria-hidden="true"> *</span></label>
            <textarea id="archive-editor-note" rows={2} value={reviewNotes} onChange={(e) => setReviewNotes(e.target.value)} required
              placeholder={contribution ? 'e.g. verified against the official episode list' : 'e.g. fixed the broadcast date per the official episode list'} />
            <p className="field__help">Shown in the audit log and to the contributor.</p>
          </div>

          {error ? <p className="notice notice--error" role="alert">{error}</p> : null}

          <div className="submission__actions">
            {deleting ? (
              <button type="button" className="btn btn--danger" disabled={busy || confirmText.trim() !== entityId.trim() || noteMissing} onClick={commit}>
                {busy ? 'Working…' : `Delete ${entityId} permanently`}
              </button>
            ) : (
              <button type="button" className="btn btn--primary" disabled={busy || !canCommit || noteMissing || (base && changes.length === 0)} onClick={commit}>
                {busy ? 'Working…' : base ? (contribution ? 'Accept & commit to the archive' : 'Commit direct edit') : contribution ? 'Accept & add to the archive' : 'Create the record'}
              </button>
            )}
            {canDeleteEntry && base && !deleting && !contribution ? (
              <button type="button" className="btn btn--ghost btn--danger" disabled={busy} onClick={() => { setDeleting(true); setConfirmText(''); }}>
                <Icon name="trash" size={15} /> Delete this entry…
              </button>
            ) : null}
            <button type="button" className="btn btn--ghost" onClick={onCancel}>Cancel</button>
          </div>
        </>
      )}
    </div>
  );
}
