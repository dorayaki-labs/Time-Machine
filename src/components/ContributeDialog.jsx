// A contribution form as a pop-up: questions on the left, live preview on the
// right. Rendered into <body>, so the page behind can be made inert.
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Icon from './Icon.jsx';
import ContributionForm from './ContributionForm.jsx';
import ContributePreview from './ContributePreview.jsx';

const CLOSE_MS = 150;

export default function ContributeDialog({ title, icon, category, choices = [], onChoose, initialValues, onDraft, onClose }) {
  const [values, setValues] = useState(initialValues ?? {});
  const [closing, setClosing] = useState(false);
  const dialogRef = useRef(null);

  const close = useCallback(() => setClosing(true), []);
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
    const onKey = (e) => { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
      root?.removeAttribute('inert');
      opener?.focus?.();
    };
  }, [close]);

  const onValuesChange = useCallback((next) => {
    setValues(next);
    onDraft(category.id, next);
  }, [category.id, onDraft]);
  const onDone = useCallback(() => onDraft(category.id, null), [category.id, onDraft]);

  return createPortal(
    <div className={`modal-overlay${closing ? ' is-closing' : ''}`} role="presentation" onMouseDown={(e) => e.target === e.currentTarget && close()}>
      <div className="modal modal--wide give-dialog" role="dialog" aria-modal="true" aria-labelledby="give-dialog-title" tabIndex={-1} ref={dialogRef}>
        <div className="modal__head">
          <h3 id="give-dialog-title"><Icon name={icon} size={18} /> {title}</h3>
          <button type="button" className="icon-btn" onClick={close} aria-label="Close"><Icon name="close" size={19} /></button>
        </div>
        <div className="give-dialog__body">
          <div className="give-dialog__form">
            {choices.length > 1 ? (
              <div className="give-dialog__choices" role="group" aria-label="What is it about?">
                {choices.map((choice) => (
                  <button
                    key={choice.id}
                    type="button"
                    className={`give-choice${choice.id === category.id ? ' is-active' : ''}`}
                    aria-pressed={choice.id === category.id}
                    onClick={() => onChoose(choice.id)}
                  >
                    {choice.label}
                  </button>
                ))}
              </div>
            ) : null}
            <ContributionForm key={category.id} category={category} initialValues={initialValues} onValuesChange={onValuesChange} onDone={onDone} />
          </div>
          <aside className="give-dialog__preview" aria-label="Preview">
            <h4>Preview</h4>
            <div inert className="give-dialog__stage"><ContributePreview category={category} values={values} /></div>
          </aside>
        </div>
      </div>
    </div>,
    document.body,
  );
}
