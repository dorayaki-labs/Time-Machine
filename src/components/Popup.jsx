// The large pop-up shared by the contribution forms and the record editors:
// content on the left, live preview on the right. Rendered into <body>, so the
// page behind can be made inert.
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Icon from './Icon.jsx';

const CLOSE_MS = 150;

/**
 * `children` may be a function: it receives `close`, which plays the closing
 * animation, and `tryClose`, which asks first when there is unsaved work. With `dirty`, closing asks first, so a stray click or Escape never
 * throws work away. With `onDiscard` the work is autosaved: it can also be left
 * for later, and only Discard forgets it.
 */
export default function Popup({ title, icon, preview = null, dirty = false, onDiscard = null, onClose, children }) {
  const titleId = useId();
  const [closing, setClosing] = useState(false);
  const [asking, setAsking] = useState(false);
  const dialogRef = useRef(null);
  const dirtyRef = useRef(dirty);
  dirtyRef.current = dirty;

  const close = useCallback(() => setClosing(true), []);
  const tryClose = useCallback(() => { if (dirtyRef.current) setAsking(true); else setClosing(true); }, []);
  useEffect(() => {
    if (!closing) return undefined;
    const timer = setTimeout(onClose, CLOSE_MS);
    return () => clearTimeout(timer);
  }, [closing]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const opener = document.activeElement;
    const root = document.getElementById('root');
    const overflow = document.body.style.overflow;
    root?.setAttribute('inert', '');
    document.body.style.overflow = 'hidden';
    dialogRef.current?.focus();
    const onKey = (e) => { if (e.key === 'Escape') tryClose(); };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
      root?.removeAttribute('inert');
      opener?.focus?.();
    };
  }, [tryClose]);

  return createPortal(
    <div className={`modal-overlay${closing ? ' is-closing' : ''}`} role="presentation" onMouseDown={(e) => e.target === e.currentTarget && tryClose()}>
      <div className="modal modal--wide give-dialog" role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1} ref={dialogRef}>
        <div className="modal__head">
          <h3 id={titleId}><Icon name={icon} size={18} /> {title}</h3>
          <button type="button" className="icon-btn" onClick={tryClose} aria-label="Close"><Icon name="close" size={19} /></button>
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
}
