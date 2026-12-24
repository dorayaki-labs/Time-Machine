// The staff archive editor as a pop-up, over whatever page it was opened from.
import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from './Icon.jsx';
import Popup from './Popup.jsx';
import ArchiveEditor from './ArchiveEditor.jsx';
import { RecordPreview } from './ContributePreview.jsx';
import { reloadCatalog } from '@/lib/catalog.js';

export default function ArchiveEditorDialog({ preset, onClose }) {
  const [state, setState] = useState({ draft: null, dirty: false, deleting: false, forget: null });
  const [done, setDone] = useState(null);
  const onState = useCallback((next) => setState(next), []);
  const finish = () => {
    onClose();
    // Afterwards, so this window is not swept away with the old page.
    if (done) reloadCatalog().catch(() => { /* the next full load retries */ });
  };

  return (
    <Popup
      icon="archive"
      title={<>Archive editor <span className="mono give-dialog__id">{preset.entityId}</span></>}
      dirty={state.dirty && !done}
      onDiscard={state.forget}
      onClose={finish}
      // Its place is kept while the record loads, so nothing jumps.
      preview={state.deleting || done ? null : state.draft ? <RecordPreview entityType={preset.entityType} id={preset.entityId} record={state.draft} /> : <span />}
    >
      {(close, tryClose) => (done ? (
        <div className="submission-result" role="status">
          <span className="submission-result__icon"><Icon name="check" size={24} /></span>
          <h3>{done.deleted ? 'Deleted from the archive' : 'Saved to the archive'}</h3>
          <p>
            {done.commit ? <>Commit <span className="mono">{done.commit.slice(0, 7)}</span>. </> : null}
            The change is recorded in the <Link to="/staff?tab=audit" onClick={close}>audit log</Link>.
          </p>
          <div className="btn-row"><button type="button" className="btn btn--primary" onClick={close}>Done</button></div>
        </div>
      ) : (
        <ArchiveEditor
          popup
          preset={preset}
          onState={onState}
          onCancel={tryClose}
          onApplied={(res) => setDone({ commit: res?.commit_sha ? String(res.commit_sha) : null, deleted: state.deleting })}
        />
      ))}
    </Popup>
  );
}
