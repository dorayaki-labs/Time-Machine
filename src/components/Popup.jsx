// The large pop-up shared by the contribution forms and the record editors:
// content on the left, live preview on the right. Rendered into <body>, so the
// page behind can be made inert.
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Icon from './Icon.jsx';
import EditingGuidelines from './EditingGuidelines.jsx';
import { useAuth } from '@/hooks/useAuth.jsx';
import { useAppSettings } from '@/hooks/useAppSettings.jsx';

const CLOSE_MS = 150;

/**
 * `children` may be a function: it receives `close`, which plays the closing
 * animation, and `tryClose`, which asks first when there is unsaved work. With `dirty`, closing asks first, so a stray click or Escape never
 * throws work away. With `onDiscard` the work is autosaved: it can also be left
 * for later, and only Discard forgets it. The book icon opens the editing
 * guidelines on top; `guide={false}` leaves it out, for the guidelines themselves.
 * While `locked`, it cannot be closed.
 */
export default function Popup({ title, icon, preview = null, dirty = false, onDiscard = null, guide = true, locked = false, onClose, children }) {
  const titleId = useId();
  const [closing, setClosing] = useState(false);
  const [asking, setAsking] = useState(false);
  const dialogRef = useRef(null);
  const dirtyRef = useRef(dirty);
  dirtyRef.current = dirty;
  const lockedRef = useRef(locked);
  lockedRef.current = locked;
  const [guideOpen, setGuideOpen] = useState(false);
  const guideRef = useRef(false);
  guideRef.current = guideOpen;

  const close = useCallback(() => setClosing(true), []);
  const tryClose = useCallback(() => { if (lockedRef.current) return; if (dirtyRef.current) setAsking(true); else setClosing(true); }, []);
  useEffect(() => {
    if (!closing) return undefined;
    const timer = setTimeout(onClose, CLOSE_MS);
    return () => clearTimeout(timer);
  }, [closing]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const opener = document.activeElement;
    const root = document.getElementById('root');
    // On top of another pop-up the page behind is already held still, and that
    // pop-up is the one that lets go of it.
    const nested = Boolean(root?.hasAttribute('inert'));
    const overflow = document.body.style.overflow;
    if (!nested) {
      root?.setAttribute('inert', '');
      document.body.style.overflow = 'hidden';
    }
    dialogRef.current?.focus();
    const onKey = (e) => { if (e.key === 'Escape' && !guideRef.current) tryClose(); };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      if (!nested) {
        document.body.style.overflow = overflow;
        root?.removeAttribute('inert');
      }
      opener?.focus?.();
    };
  }, [tryClose]);

  // The first time someone can really edit, the guidelines come up by
  // themselves. After the effect above, so this pop-up is in place under them.
  const { user, ready, backendConfigured } = useAuth();
  const { settings } = useAppSettings();
  const introduce = guide && !settings.guidelinesSeen && (!backendConfigured || (ready && Boolean(user)));
  const introduced = useRef(false);
  useEffect(() => {
    if (!introduce || introduced.current) return;
    introduced.current = true;
    setGuideOpen(true);
  }, [introduce]);

  const popup = createPortal(
    <div className={`modal-overlay${closing ? ' is-closing' : ''}`} inert={guideOpen} role="presentation" onMouseDown={(e) => e.target === e.currentTarget && tryClose()}>
      <div className="modal modal--wide give-dialog" role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1} ref={dialogRef}>
        <div className="modal__head">
          <h3 id={titleId}><Icon name={icon} size={18} /> {title}</h3>
          <div className="modal__actions">
            {guide ? (
              <button type="button" className="icon-btn" onClick={() => setGuideOpen(true)} aria-haspopup="dialog"
                aria-label="Editing guidelines" title="Editing guidelines"><Icon name="book" size={19} /></button>
            ) : null}
            <button type="button" className="icon-btn" onClick={tryClose} disabled={locked} aria-label="Close"><Icon name="close" size={19} /></button>
          </div>
        </div>
        {asking ? (
          <div className="give-dialog__ask" role="alert">
            <span>{onDiscard ? 'You are not finished yet.' : 'Close without saving your changes?'}</span>
            <button type="button" className="btn btn--ghost btn--sm" autoFocus onClick={() => setAsking(false)}>Keep editing</button>
            {onDiscard ? <button type="button" className="btn btn--ghost btn--sm" onClick={close}>Finish later</button> : null}
            <button type="button" className="btn btn--ghost btn--danger btn--sm" onClick={() => { onDiscard?.(); close(); }}>Discard</button>
          </div>
        ) : null}
        <div className={`give-dialog__body${preview ? '' : ' give-dialog__body--single'}`}>
          <div className="give-dialog__form">{typeof children === 'function' ? children(close, tryClose) : children}</div>
          {preview ? (
            <aside className="give-dialog__preview" aria-label="Preview">
              <h4>Preview</h4>
              <div inert className="give-dialog__stage">{preview}</div>
            </aside>
          ) : null}
        </div>
      </div>
    </div>,
    document.body,
  );
  return <>{popup}{guideOpen ? <GuidelinesPopup onClose={() => setGuideOpen(false)} /> : null}</>;
}

const READ_SECONDS = 5;

/** The editing guidelines. The first time they stay open for a few seconds;
 *  closing them in any way after that remembers they were read. */
export function GuidelinesPopup({ onClose }) {
  const { settings, update } = useAppSettings();
  const [first] = useState(!settings.guidelinesSeen);
  const [left, setLeft] = useState(first ? READ_SECONDS : 0);
  useEffect(() => {
    if (!left) return undefined;
    const timer = setTimeout(() => setLeft(left - 1), 1000);
    return () => clearTimeout(timer);
  }, [left]);
  const finish = () => { if (first) update('guidelinesSeen', true); onClose(); };
  return (
    <Popup icon="book" title="Editing guidelines" guide={false} locked={left > 0} onClose={finish}>
      {(close) => (
        <div className="archive-popup">
          <p className="guide__intro">
            {first ? 'Welcome! Please read this before your first edit. ' : 'The rules for adding to the archive. '}
            Choose a section to open it. You can always come back with the book icon at the top of an editor.
          </p>
          <EditingGuidelines />
          <div className="submission__actions">
            <button type="button" className="btn btn--primary guide__done" disabled={left > 0} onClick={close}>{left ? `Got it (${left})` : 'Got it'}</button>
          </div>
        </div>
      )}
    </Popup>
  );
}
