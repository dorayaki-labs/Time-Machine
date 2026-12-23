// The settings page: how the site behaves and which effects it uses, on top of
// any theme (the Customisation Studio owns colours, fonts and sizes). The top
// bar has its own screen. Everything applies live and persists locally.

import { useState } from 'react';
import { Link } from 'react-router-dom';
import PageContainer from '@/components/PageContainer.jsx';
import Icon from '@/components/Icon.jsx';
import useDocumentTitle from '@/hooks/useDocumentTitle.js';
import { ToggleControl } from '@/components/studio/Controls.jsx';
import { useAppSettings } from '@/hooks/useAppSettings.jsx';
import { APP_SETTINGS } from '@/lib/appSettings.js';

const GROUPS = [
  { id: 'cards', icon: 'film', title: 'Cards', keys: ['cardHover', 'cardGlow', 'cardDescriptions', 'cardBadges'] },
  { id: 'look', icon: 'eye', title: 'Look and motion', keys: ['animations', 'posterGlow', 'paperGrain', 'underlineLinks'] },
  { id: 'home', icon: 'user', title: 'Your home page', note: 'What you see on the home page when you are signed in.', keys: ['homePicks', 'homeRecent', 'homeHelp', 'homeEpisodes'] },
  { id: 'community', icon: 'bell', title: 'Popups', keys: ['discordPopup'] },
];

function LinkRow({ to, icon, title, text, state }) {
  return (
    <Link to={to} state={state} className="settings-link">
      <span className="settings-link__icon"><Icon name={icon} size={20} /></span>
      <span><strong>{title}</strong><span>{text}</span></span>
      <Icon name="chevronRight" size={18} className="settings-link__chev" />
    </Link>
  );
}

export default function Settings() {
  useDocumentTitle('Settings');
  const { settings, update, resetAll } = useAppSettings();
  const [confirmReset, setConfirmReset] = useState(false);

  return (
    <PageContainer className="settings-page">
      <div className="page-opening">
        <h1>Settings</h1>
        <p className="page-opening__lead">Changes apply right away and are saved in this browser.</p>
      </div>

      <div className="settings-links">
        <LinkRow to="/settings/top-bar" icon="menu" title="Top bar" text="Reorder the pages and choose which buttons show" />
        <LinkRow to="/customize" state={{ from: 'settings' }} icon="palette" title="Themes" text="Colours, fonts, card size and more" />
      </div>

      {GROUPS.map((group) => (
        <section key={group.id} className="detail-section settings-section" aria-labelledby={`settings-${group.id}-title`}>
          <header className="detail-section__head">
            <h2 id={`settings-${group.id}-title`}><Icon name={group.icon} size={15} /> {group.title}</h2>
          </header>
          {group.note ? <p className="muted settings-section__hint">{group.note}</p> : null}
          <div className="settings-controls">
            {group.keys.map((key) => (
              <ToggleControl
                key={key}
                label={APP_SETTINGS[key].label}
                help={APP_SETTINGS[key].description}
                value={settings[key]}
                onChange={(v) => update(key, v)}
              />
            ))}
          </div>
        </section>
      ))}

      {/* ------------------------------------------------ danger zone */}
      <section className="detail-section settings-section settings-section--danger" aria-labelledby="settings-reset-title">
        <header className="detail-section__head">
          <h2 id="settings-reset-title"><Icon name="alert" size={15} /> Reset</h2>
        </header>
        <p className="muted settings-section__hint">
          Puts every setting here, and the top bar, back to how the archive ships. Your themes
          (Customisation Studio) and account are not touched.
        </p>
        {confirmReset ? (
          <div className="btn-row" role="alertdialog" aria-label="Confirm reset">
            <span className="mono small">Reset all settings?</span>
            <button type="button" className="btn btn--danger"
              onClick={() => { resetAll(); setConfirmReset(false); }}>Yes, reset everything</button>
            <button type="button" className="btn btn--ghost" onClick={() => setConfirmReset(false)}>Cancel</button>
          </div>
        ) : (
          <button type="button" className="btn btn--ghost btn--danger" onClick={() => setConfirmReset(true)}>
            <Icon name="trash" size={15} /> Reset all settings
          </button>
        )}
      </section>
    </PageContainer>
  );
}
