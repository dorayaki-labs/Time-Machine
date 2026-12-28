// "Edit & send for review", the member-facing record editor shown as a
// dialog on every archive detail page. Loads the raw record file, lets the
// user edit it (structured or raw JSON), shows exactly what will change, and
// submits it as an `archive-edit` contribution: the patch is applied to the
// repository only once a checker accepts it. Nothing here bypasses review.

import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from './Icon.jsx';
import Avatar from './Avatar.jsx';
import ChangesTable from './ChangesTable.jsx';
import DraftNotice from './DraftNotice.jsx';
import Popup from './Popup.jsx';
import { RecordPreview } from './ContributePreview.jsx';
import RecordEditor, { findEntity } from './RecordEditor.jsx';
import { useAuth } from '@/hooks/useAuth.jsx';
import useAutosave from '@/hooks/useAutosave.js';
import { deepDiff } from '@/lib/diff.js';
import { mergeEdit, readDraft } from '@/lib/drafts.js';
import { whenFresh } from '@/lib/catalog.js';
import { submitArchiveEdit } from '@/lib/staffApi.js';
import { entityTypeFor } from './EntryActions.jsx';

export default function EntryEditDialog({ entry, onClose }) {
  const { user, profile, ready, backendConfigured, signIn } = useAuth();
  const entityType = entityTypeFor(entry);
  const [draft, setDraft] = useState(null);
  const [base, setBase] = useState(null);
  const [rawJson, setRawJson] = useState('');
  const [showRaw, setShowRaw] = useState(false);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [done, setDone] = useState(null);
  const [missing, setMissing] = useState(false);
  const [restored, setRestored] = useState(null); // { at, clashes } when an unfinished edit came back

  const draftKey = `${entityType}:${entry.id}`;
  const open = (record) => { setDraft(structuredClone(record)); setRawJson(JSON.stringify(record, null, 2)); };

  useEffect(() => {
    // Raw record file, the server compares it against GitHub for freshness. So
    // wait until anything newer has arrived.
    let active = true;
    whenFresh().then(() => {
    const raw = findEntity(entityType, entry.id);
    if (active && raw) {
      setBase(structuredClone(raw));
      const saved = readDraft(draftKey);
      const merged = saved?.base ? mergeEdit(saved.base, saved.record, raw) : null;
      setRestored(merged ? { at: saved.at, clashes: merged.clashes } : null);
      if (merged) setNote(saved.note ?? '');
      open(merged?.record ?? raw);
    } else if (active) setMissing(true);
    });
    return () => { active = false; };
  }, [entityType, entry.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const setField = (path, value) => setDraft((d) => {
    const next = structuredClone(d);
    const parts = path.split('.');
    let node = next;
    for (let i = 0; i < parts.length - 1; i += 1) node = node[parts[i]] ??= {};
    node[parts[parts.length - 1]] = value;
    return next;
  });

  const changes = useMemo(() => (base && draft ? deepDiff(base, draft) : []), [base, draft]);

  const unfinished = useMemo(() => {
    if (!base || !draft) return undefined;
    return changes.length || note.trim() ? { base, record: draft, note } : null;
  }, [base, draft, changes, note]);
  const forget = useAutosave(draftKey, unfinished);

  const submit = async () => {
    setBusy(true); setError(null);
    try {
      const record = showRaw ? JSON.parse(rawJson) : draft;
      const res = await submitArchiveEdit({
        entityType,
        entityId: entry.id,
        record,
        baseRecord: base,
        note: note.trim() || null,
      });
      forget();
      setDone(res);
    } catch (err) {
      setError(err.message);
    } finally { setBusy(false); }
  };

  const editing = backendConfigured && ready && user && draft && !done;

  return (
    <Popup
      icon="edit"
      title={<>Edit <span className="mono give-dialog__id">{entry.id}</span></>}
      dirty={Boolean(editing) && changes.length > 0}
      onDiscard={forget}
      onClose={onClose}
      preview={editing ? <RecordPreview entityType={entityType} id={entry.id} record={draft} /> : null}
    >
      {(close, tryClose) => (
        !backendConfigured ? (
          <p className="notice">The contribution backend is not connected, so direct edits cannot be sent.</p>
        ) : done ? (
          <div>
            <div className="submission-result" role="status">
              <span className="submission-result__icon"><Icon name="check" size={24} /></span>
              <h4>Sent for review as #{done.number}</h4>
              <p>
                A checker sees your exact changes and can accept them in one click. The moment they
                do, the record updates in the repository and appears here without a redeploy.
                Track it in <Link to="/account">My contributions</Link>.
              </p>
              <div className="btn-row"><button type="button" className="btn btn--primary" onClick={close}>Done</button></div>
            </div>
          </div>
        ) : !ready ? (
          <div><p className="muted small">Checking your session…</p></div>
        ) : !user ? (
          <div>
            <div className="submission-result submission-result--gate" role="note">
              <span className="submission-result__icon"><Icon name="user" size={24} /></span>
              <h4>Sign in to edit the archive</h4>
              <p>Edits are tied to a Discord account so we can credit you and follow up. Browsing stays open to everyone; editing needs an account.</p>
              <div className="btn-row"><button type="button" className="btn btn--primary" onClick={signIn}><Icon name="user" size={16} /> Sign in with Discord</button></div>
            </div>
          </div>
        ) : !draft && !missing ? (
          <div><p className="muted small">Getting the newest version…</p></div>
        ) : !draft ? (
          <div><p className="notice notice--warn">This record could not be loaded for editing. Refresh the page and try again.</p></div>
        ) : (
          <div className="archive-popup">
            <div>
              <DraftNotice restored={restored} onStartOver={() => { open(base); setNote(''); setRestored(null); }} />
              <p className="submission__meta" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Avatar name={profile?.display_name} url={profile?.avatar_url} size={26} />
                You are proposing a change to the public record. Nothing is published until a checker accepts it.
              </p>

              <div className="btn-row" style={{ margin: '0.6rem 0' }}>
                <button type="button" className={`btn btn--ghost${showRaw ? ' is-active' : ''}`}
                  onClick={() => { setShowRaw((v) => !v); setRawJson(JSON.stringify(draft, null, 2)); }}>
                  {showRaw ? 'Structured editor' : 'Raw JSON editor'}
                </button>
              </div>

              {showRaw ? (
                <div className="field">
                  <label>Raw JSON <span className="field__opt">(advanced: malformed JSON cannot be submitted)</span></label>
                  <textarea rows={16} className="mono" value={rawJson} spellCheck={false}
                    onChange={(e) => setRawJson(e.target.value)}
                    onBlur={() => { try { setDraft(JSON.parse(rawJson)); setError(null); } catch (err) { setError(`Invalid JSON: ${err.message}`); } }} />
                </div>
              ) : (
                <RecordEditor entityType={entityType} draft={draft} setField={setField} />
              )}

              <h4 className="section-heading" style={{ marginTop: '1.2rem' }}>Your changes</h4>
              <ChangesTable changes={changes} empty="Nothing has been changed yet." />

              <div className="field" style={{ marginTop: '1rem' }}>
                <label htmlFor="entry-edit-note">What did you change and why? <span className="field__req" aria-hidden="true"> *</span></label>
                <textarea id="entry-edit-note" rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. corrected the broadcast date per the official episode list" required />
                <p className="field__help">A short source or reason helps the checker accept your edit in one click.</p>
              </div>

              {error ? <p className="notice notice--error" role="alert">{error}</p> : null}
            </div>
            <div className="submission__actions">
              <button type="button" className="btn btn--primary" disabled={busy || changes.length === 0 || !note.trim()}
                title={!note.trim() ? 'Describe what you changed and why first' : undefined} onClick={submit}>
                {busy ? 'Sending…' : 'Send for review'}
              </button>
              <button type="button" className="btn btn--ghost" onClick={tryClose}>Cancel</button>
            </div>
          </div>
        )
      )}
    </Popup>
  );
}
