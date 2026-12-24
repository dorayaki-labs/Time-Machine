// A contribution form as a pop-up, with a live preview of the result.
import { useCallback, useState } from 'react';
import Popup from './Popup.jsx';
import ContributionForm from './ContributionForm.jsx';
import ContributePreview from './ContributePreview.jsx';

export default function ContributeDialog({ title, icon, category, choices = [], onChoose, initialValues, onDraft, onClose }) {
  const [values, setValues] = useState(initialValues ?? {});

  const onValuesChange = useCallback((next) => {
    setValues(next);
    onDraft(category.id, next);
  }, [category.id, onDraft]);
  const onDone = useCallback(() => onDraft(category.id, null), [category.id, onDraft]);

  return (
    <Popup title={title} icon={icon} onClose={onClose} preview={<ContributePreview category={category} values={values} />}>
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
    </Popup>
  );
}
