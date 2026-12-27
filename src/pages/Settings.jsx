// The settings page: how the site behaves and which effects it uses, on top of
// any theme (the Customisation Studio owns colours, fonts and sizes). The top
// bar has its own screen. Everything applies live and persists locally.

import { useState } from 'react';
import { Link } from 'react-router-dom';
import PageContainer from '@/components/PageContainer.jsx';
import Avatar from '@/components/Avatar.jsx';
import Icon from '@/components/Icon.jsx';
import useDocumentTitle from '@/hooks/useDocumentTitle.js';
import { ToggleControl } from '@/components/studio/Controls.jsx';
import { useAuth } from '@/hooks/useAuth.jsx';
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

/** Who is signed in, with the way out right there. */
function AccountCard() {
  const { user, profile, ready, backendConfigured, signIn, signOut } = useAuth();
  if (!backendConfigured || !ready) return null;
  if (!user) {
    return (
      <div className="settings-account">
        <div className="settings-account__name"><strong>Not signed in</strong><span>Sign in to set your name and privacy.</span></div>
        <button type="button" className="btn btn--primary btn--sm" onClick={() => signIn()}>Sign in with Discord</button>
      </div>
    );
  }
  const name = profile?.display_name ?? 'Member';
  return (
    <div className="settings-account">
      <Avatar name={name} url={profile?.avatar_url} size={44} />
      <div className="settings-account__name"><strong>{name}</strong>{profile?.username ? <span>@{profile.username}</span> : null}</div>
      <Link to="/account" className="btn btn--ghost btn--sm">My profile</Link>
      <button type="button" className="btn btn--ghost btn--sm" onClick={() => signOut()}><Icon name="logout" size={15} /> Log out</button>
    </div>
  );
}

export default function Settings() {
  useDocumentTitle('Settings');
  const { settings, update, resetAll } = useAppSettings();
  const { user } = useAuth();
  const [confirmReset, setConfirmReset] = useState(false);

  return (
    <PageContainer className="settings-page">
      <div className="page-opening">
        <h1>Settings</h1>
        <p className="page-opening__lead">{user ? 'Changes apply right away and are saved to your account.' : 'Changes apply right away and are saved in this browser.'}</p>
      </div>

      <AccountCard />
      <div className="settings-links">
        {user ? <LinkRow to="/settings/account" icon="user" title="Account" text="Name, privacy, notifications, sign-in and your data" /> : null}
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
