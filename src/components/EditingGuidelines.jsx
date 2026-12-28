// The editing guidelines as six sections that fold open. Shown by
// GuidelinesPopup (Popup.jsx), both the first time and from the book icon.
import { useEffect, useId, useState } from 'react';
import Icon from './Icon.jsx';
import { GUIDELINES } from '@/lib/guidelines.js';
import '@/styles/guidelines.css';

function Examples({ kind, items }) {
  if (!items?.length) return null;
  const good = kind === 'good';
  return (
    <ul className={`guide__examples guide__examples--${kind}`}>
      {items.map((text) => (
        <li key={text}>
          <Icon name={good ? 'check' : 'close'} size={15} title={good ? 'Correct' : 'Incorrect'} />
          <span>{text}</span>
        </li>
      ))}
    </ul>
  );
}

export default function EditingGuidelines() {
  const id = useId();
  const [open, setOpen] = useState([]);
  // The first section unfolds once the pop-up itself has settled.
  useEffect(() => {
    const timer = setTimeout(() => setOpen((list) => (list.length ? list : [0])), 280);
    return () => clearTimeout(timer);
  }, []);
  const toggle = (i) => setOpen((list) => (list.includes(i) ? list.filter((n) => n !== i) : [...list, i]));

  return (
    <div className="guide">
      {GUIDELINES.map((section, i) => (
        <div key={section.title} className={`guide__section${open.includes(i) ? ' is-open' : ''}`}>
          <h3 className="guide__head">
            <button type="button" aria-expanded={open.includes(i)} aria-controls={`${id}-${i}`} onClick={() => toggle(i)}>
              <span className="guide__num">{i + 1}</span>
              <span className="guide__title">{section.title}</span>
              <Icon name="chevronDown" size={17} className="guide__chev" />
            </button>
          </h3>
          <div className="guide__panel" id={`${id}-${i}`}>
          <div className="guide__rules">
            {section.rules.map((rule, j) => (
              <section key={rule.title} className={`guide__rule${rule.important ? ' is-important' : ''}`}>
                <h4>
                  <span className="guide__sub">{i + 1}.{j + 1}</span> {rule.title}
                  {rule.important ? <span className="guide__flag">Important</span> : null}
                </h4>
                <p>{rule.text}</p>
                {rule.list ? (
                  <div className="guide__list">
                    <p>{rule.list.label}</p>
                    <ol>{rule.list.items.map((item) => <li key={item}>{item}</li>)}</ol>
                    <p>Main episode title:</p>
                  </div>
                ) : null}
                <Examples kind="good" items={rule.good} />
                <Examples kind="bad" items={rule.bad} />
              </section>
            ))}
          </div>
          </div>
        </div>
      ))}
    </div>
  );
}
