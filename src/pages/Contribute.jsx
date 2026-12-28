import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import PageContainer from '@/components/PageContainer.jsx';
import ContributeDialog from '@/components/ContributeDialog.jsx';
import { GuidelinesPopup } from '@/components/Popup.jsx';
import Icon from '@/components/Icon.jsx';
import useDocumentTitle from '@/hooks/useDocumentTitle.js';
import { CONTRIBUTION_CATEGORIES } from '@/lib/contributionForms.js';
import { choicesFor, keepDraft, STARTS, startFor, startingValues } from '@/lib/contributeStarts.js';
import { RecentContributions } from './Home.jsx';
import '@/styles/contribute.css';

const CATEGORY_ICONS = {
  'missing-entry': 'archive',
  'metadata-correction': 'check',
  character: 'user',
  gadget: 'gadget',
  images: 'film',
  source: 'play',
  'broken-source': 'alert',
};

const STEPS = [
  ['archive', 'Pick a card', 'Choose the one that fits what you know. You can switch at any time.'],
  ['user', 'Sign in with Discord', 'This is how you get credit for what you add.'],
  ['edit', 'Tell us what you know', 'Fill in what you can. Anything marked optional can stay empty.'],
  ['check', 'Someone checks it', 'A person on the team reads it before it goes on the site. You can follow it on your account page.'],
];

export default function Contribute() {
  useDocumentTitle('Contribute');
  const [params, setParams] = useSearchParams();
  const requested = params.get('category');
  const entry = params.get('entry');
  const [active, setActive] = useState(null);
  const [guideOpen, setGuideOpen] = useState(false);
  const saveDraft = useCallback((id, values) => keepDraft(id, values, entry), [entry]);

  useEffect(() => {
    if (requested && CONTRIBUTION_CATEGORIES.some((c) => c.id === requested)) setActive(requested);
  }, [requested]);

  const current = CONTRIBUTION_CATEGORIES.find((c) => c.id === active) ?? null;

  const start = startFor(active);

  const choose = (id) => {
    setActive(id);
    const next = {};
    if (id) next.category = id;
    if (id && entry) next.entry = entry;
    setParams(next, { replace: true });
  };

  return (
    <PageContainer className="contribute contribute--full">
      <header className="page-head">
        <p className="eyebrow">Contribute</p>
        <h1>Help build the archive.</h1>
        <p className="page-head__lead">
          Found a video, spotted a mistake, or know an episode we are missing? The fastest route is
          the <strong>Edit this entry</strong> button on any episode, movie, character or gadget
          page. It opens the record with your changes ready for a checker to accept in one click.
          The forms below cover everything else.
        </p>
        <ul className="contribute-assurances" aria-label="What contributing involves">
          <li><Icon name="check" size={14} /> Discord sign-in</li>
          <li><Icon name="check" size={14} /> Everything is reviewed before publishing</li>
          <li><Icon name="check" size={14} /> Follow your submissions in “My contributions”</li>
        </ul>
        <button type="button" className="btn btn--ghost btn--sm contribute-guide" aria-haspopup="dialog" onClick={() => setGuideOpen(true)}>
          <Icon name="book" size={16} /> Editing guidelines
        </button>
      </header>

      <div className="give-cards">
        {STARTS.map((item) => {
          const open = start?.id === item.id;
          return (
            <button
              key={item.id}
              type="button"
              className={`give-card${open ? ' is-active' : ''}`}
              aria-haspopup="dialog"
              onClick={() => choose(item.forms[0])}
            >
              <span className="give-card__icon"><Icon name={item.icon} size={21} /></span>
              <span className="give-card__title">{item.title}</span>
              <span className="give-card__text">{item.text}</span>
              <Icon name="chevronRight" size={16} className="give-card__chev" />
            </button>
          );
        })}
      </div>

      {guideOpen ? <GuidelinesPopup onClose={() => setGuideOpen(false)} /> : null}

      {start && current ? (
        <ContributeDialog
          title={start.title}
          icon={start.icon}
          category={current}
          choices={choicesFor(start)}
          onChoose={choose}
          initialValues={startingValues(current.id, entry)}
          onDraft={saveDraft}
          onClose={() => choose(null)}
        />
      ) : null}

      <section className="give-how" aria-labelledby="give-how-title">
        <h2 id="give-how-title">How it works</h2>
        <ol>
          {STEPS.map(([icon, title, text], i) => (
            <li key={title}>
              <span className="give-how__num" aria-hidden="true">{i + 1}</span>
              <div>
                <h3><Icon name={icon} size={16} /> {title}</h3>
                <p>{text}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="give-types" aria-labelledby="give-types-title">
        <h2 id="give-types-title">All types</h2>
        <ul className="form-picker">
          {CONTRIBUTION_CATEGORIES.map((c) => (
            <li key={c.id}>
              <button
                type="button"
                className={`form-picker__item${active === c.id ? ' is-active' : ''}`}
                aria-haspopup="dialog"
                onClick={() => choose(c.id)}
              >
                <span className="form-picker__icon"><Icon name={CATEGORY_ICONS[c.id] ?? 'archive'} size={18} /></span>
                <span className="form-picker__body">
                  <span className="form-picker__label">{c.label}</span>
                  <span className="form-picker__summary">{c.summary}</span>
                </span>
                <Icon name="chevronRight" size={16} className="form-picker__chev" />
              </button>
            </li>
          ))}
        </ul>
      </section>

      <section className="give-recent" aria-labelledby="give-recent-title">
        <header className="section-head section-head--row">
          <div>
            <h2 id="give-recent-title">Recent contributions</h2>
            <p>What the community changed lately.</p>
          </div>
          <Link to="/log" className="btn btn--ghost btn--sm">Full contribution log</Link>
        </header>
        <RecentContributions />
      </section>
    </PageContainer>
  );
}
