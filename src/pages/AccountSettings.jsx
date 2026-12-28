// Settings > Account: who you are here, what others see of you, which
// notifications arrive, signing out, and leaving. The server checks every
// change again (supabase/functions/_shared/handlers/account.js).

import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import PageContainer from '@/components/PageContainer.jsx';
import { BoxesSkeleton } from '@/components/Skeletons.jsx';
import EmptyState from '@/components/EmptyState.jsx';
import Avatar from '@/components/Avatar.jsx';
import Icon from '@/components/Icon.jsx';
import RoleBadge from '@/components/RoleBadge.jsx';
import { profilePath } from '@/components/PersonLink.jsx';
import { ToggleControl } from '@/components/studio/Controls.jsx';
import useDocumentTitle from '@/hooks/useDocumentTitle.js';
import { useAuth } from '@/hooks/useAuth.jsx';
import { updateAccount, deleteAccount, collectMyData } from '@/lib/accountApi.js';

const TABS = [
  ['profile', 'user', 'Profile'],
  ['privacy', 'eye', 'Privacy'],
  ['notifications', 'bell', 'Notifications'],
  ['security', 'shield', 'Sign-in'],
  ['data', 'archive', 'Your data'],
];
const NAME_MAX = 32;
const BIO_MAX = 200;

// [column, label, help, default]. show_activity is left out until the database
// has it (migration 0009).
const PRIVACY = [
  ['show_contributions', 'Show my contributions', 'Your profile page shows your numbers, your activity calendar and the list of what you sent in. You can also appear in "Most active contributors". Off by default.', false],
  ['show_activity', 'Show my activity', 'Your profile page shows your activity calendar and how much of the catalogue you filled in, without the list of what you sent in. Only works while "Show my name on my contributions" is on. Off by default.', false],
  ['show_name_in_log', 'Show my name on my contributions', 'Off: the contribution log and the archive pages say "Anonymous member" and do not link to you. Staff still see who sent what, and names already saved on GitHub stay there.', true],
  ['show_picture', 'Show my picture', 'Off: others see the first letter of your name instead.', true],
  ['show_join_date', 'Show when I joined', 'The date on your profile page.', true],
];
const NOTIFY = [
  ['notify_accepted', 'Accepted', 'Something you sent in is now part of the archive.', true],
  ['notify_declined', 'Declined', 'Something you sent in was not accepted.', true],
  ['notify_deleted', 'Deleted', 'Something you sent in was removed.', true],
];

function Section({ id, icon, title, note, danger = false, children }) {
  return (
    <section className={`account-box${danger ? ' account-box--danger' : ''}`} aria-labelledby={`account-${id}`}>
      <h2 id={`account-${id}`}><Icon name={icon} size={18} /> {title}</h2>
      {note ? <p className="muted">{note}</p> : null}
      {children}
    </section>
  );
}

function Message({ state }) {
  if (!state) return null;
  return <p className={`notice${state.error ? ' notice--error' : ''}`} role={state.error ? 'alert' : 'status'}><Icon name={state.error ? 'alert' : 'check'} size={16} /> {state.text}</p>;
}

function ProfileTab({ profile, save }) {
  const [name, setName] = useState(profile.display_name ?? '');
  const [bio, setBio] = useState(profile.bio ?? '');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null);
  useEffect(() => { setName(profile.display_name ?? ''); }, [profile.display_name]);
  useEffect(() => { setBio(profile.bio ?? ''); }, [profile.bio]);

  const changes = {
    ...(name.trim() !== (profile.display_name ?? '') ? { displayName: name } : {}),
    ...(bio.trim() !== (profile.bio ?? '') ? { bio } : {}),
  };
  const send = async (what, text) => {
    setBusy(true); setMessage(null);
    try { await save(what); setMessage({ text }); } catch (err) { setMessage({ error: true, text: err.message }); }
    setBusy(false);
  };

  return (
    <Section id="profile" icon="user" title="Profile">
      <form className="account-form" onSubmit={(e) => { e.preventDefault(); send(changes, 'Saved.'); }}>
        <div className="account-form__preview">
          <Avatar name={name || '?'} url={profile.avatar_url} size={64} />
          <div>
            <strong>{name.trim() || 'Your name'} <RoleBadge role={profile.role} /></strong>
            {profile.username ? <span className="mono">@{profile.username}</span> : null}
            {bio.trim() ? <p>{bio}</p> : null}
          </div>
        </div>
        <div className="field">
          <label htmlFor="account-name">Display name</label>
          <input id="account-name" type="text" value={name} minLength={2} maxLength={NAME_MAX} required autoComplete="nickname" onChange={(e) => setName(e.target.value)} />
          <p className="field__help">
            {profile.display_name_custom ? 'Signing in does not change this name.' : 'This is your Discord name. Once you change it, it stays the way you set it.'}
            {profile.username ? ' Your @username and the address of your page come from Discord.' : ''}
          </p>
        </div>
        <div className="field">
          <label htmlFor="account-bio">About you <span className="field__opt">(optional, {BIO_MAX - bio.length} left)</span></label>
          <textarea id="account-bio" rows={3} value={bio} maxLength={BIO_MAX} placeholder="Everyone can read this on your profile page." onChange={(e) => setBio(e.target.value)} />
        </div>
        <Message state={message} />
        <div className="btn-row">
          <button type="submit" className="btn btn--primary" disabled={busy || !Object.keys(changes).length}>{busy ? 'Saving…' : 'Save'}</button>
          {profile.display_name_custom ? <button type="button" className="btn btn--ghost" disabled={busy} onClick={() => send({ displayName: null }, 'You are using your Discord name again.')}>Use my Discord name</button> : null}
          {profile.username ? <Link className="btn btn--ghost" to={profilePath(profile.username)}>See my public page</Link> : null}
        </div>
      </form>
    </Section>
  );
}

/** Switches that save the moment they are flipped, and flip back on failure. */
function Switches({ rows, profile, save }) {
  const [pending, setPending] = useState({});
  const [message, setMessage] = useState(null);
  const flip = async (key, value) => {
    setMessage(null);
    setPending((p) => ({ ...p, [key]: value }));
    try { await save({ [key]: value }); } catch (err) { setMessage({ error: true, text: err.message }); }
    setPending(({ [key]: _, ...rest }) => rest);
  };
  return (
    <>
      <div className="settings-controls">
        {rows.map(([key, label, help, fallback]) => (
          <ToggleControl key={key} label={label} help={help} value={pending[key] ?? profile[key] ?? fallback} onChange={(v) => { if (!(key in pending)) flip(key, v); }} />
        ))}
      </div>
      <Message state={message} />
    </>
  );
}

function SecurityTab({ user, profile, signOut }) {
  const [message, setMessage] = useState(null);
  const [busy, setBusy] = useState(false);
  const out = async (scope, done) => {
    setBusy(true); setMessage(null);
    const error = await signOut(scope);
    setBusy(false);
    if (error) setMessage({ error: true, text: `That did not work (${error.message}). Try again.` });
    else if (done) setMessage({ text: done });
  };
  return (
    <>
      <Section id="signin" icon="user" title="Signed in with Discord" note="Your password, username and picture are managed by Discord. We never see your password.">
        <dl className="account-facts">
          <div><dt>Username</dt><dd>{profile.username ? `@${profile.username}` : 'Unknown'}</dd></div>
          {user.email ? <div><dt>Email</dt><dd>{user.email} <span className="muted small">never shown on your page</span></dd></div> : null}
        </dl>
      </Section>
      <Section id="logout" icon="logout" title="Log out">
        <div className="btn-row">
          <button type="button" className="btn btn--primary" disabled={busy} onClick={() => out('local')}><Icon name="logout" size={15} /> Log out</button>
          <button type="button" className="btn btn--ghost" disabled={busy} onClick={() => out('others', 'Your other devices are logged out. They can take up to an hour to notice.')}>Log out other devices</button>
          <button type="button" className="btn btn--ghost" disabled={busy} onClick={() => out('global')}>Log out everywhere</button>
        </div>
        <Message state={message} />
      </Section>
    </>
  );
}

function DataTab({ user, profile, signOut }) {
  const navigate = useNavigate();
  const [message, setMessage] = useState(null);
  const [busy, setBusy] = useState(null);
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState('');
  const owner = profile.role === 'owner';

  const download = async () => {
    setBusy('download'); setMessage(null);
    try {
      const url = URL.createObjectURL(new Blob([JSON.stringify(await collectMyData(user, profile), null, 2)], { type: 'application/json' }));
      const a = Object.assign(document.createElement('a'), { href: url, download: 'time-machine-my-data.json' });
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    } catch (err) { setMessage({ error: true, text: `Your data could not be collected (${err.message}).` }); }
    setBusy(null);
  };
  const remove = async (e) => {
    e.preventDefault();
    setBusy('delete'); setMessage(null);
    try {
      await deleteAccount();
      await signOut('local');
      navigate('/', { replace: true });
    } catch (err) { setMessage({ error: true, text: err.message }); setBusy(null); }
  };

  return (
    <>
      <Section id="download" icon="download" title="Download my data" note="Your account, settings, contributions and notifications in one file.">
        <div className="btn-row"><button type="button" className="btn btn--ghost" disabled={Boolean(busy)} onClick={download}><Icon name="download" size={15} /> {busy === 'download' ? 'Collecting…' : 'Download'}</button></div>
      </Section>
      <Section id="delete" icon="trash" title="Delete my account" danger>
        {owner ? <p className="muted">Owner accounts cannot be deleted here, because the archive would be left without one.</p> : (
          <>
            <ul className="account-delete__facts">
              <li>Your name, picture, bio, settings and notifications are removed. This cannot be undone.</li>
              <li>What you added to the archive stays, under the name "Deleted account".</li>
              <li>Staff records of past actions and the public history on GitHub can still hold your old name.</li>
            </ul>
            {open ? (
              <form className="account-form" onSubmit={remove}>
                <div className="field">
                  <label htmlFor="account-delete-confirm">Type <strong>delete</strong> to confirm</label>
                  <input id="account-delete-confirm" type="text" value={typed} autoFocus autoComplete="off" autoCapitalize="none" spellCheck={false} onChange={(e) => setTyped(e.target.value)} />
                </div>
                <div className="btn-row">
                  <button type="submit" className="btn btn--danger" disabled={Boolean(busy) || typed.trim().toLowerCase() !== 'delete'}>{busy === 'delete' ? 'Deleting…' : 'Delete my account for good'}</button>
                  <button type="button" className="btn btn--ghost" disabled={Boolean(busy)} onClick={() => { setOpen(false); setTyped(''); }}>Cancel</button>
                </div>
              </form>
            ) : <div className="btn-row"><button type="button" className="btn btn--ghost btn--danger" onClick={() => setOpen(true)}><Icon name="trash" size={15} /> Delete my account</button></div>}
          </>
        )}
      </Section>
      <Message state={message} />
      <p className="muted small">More about what we keep and why: <Link className="text-link" to="/privacy">Privacy Policy</Link>.</p>
    </>
  );
}

export default function AccountSettings() {
  useDocumentTitle('Account settings');
  const { user, profile, ready, backendConfigured, signIn, signOut, refresh } = useAuth();
  const [params, setParams] = useSearchParams();
  const tab = TABS.some(([id]) => id === params.get('tab')) ? params.get('tab') : 'profile';

  const save = async (changes) => { await updateAccount(changes); await refresh(); };

  let content;
  if (!backendConfigured) {
    content = <EmptyState icon="user" title="Accounts are not connected here" message="The archive works without one." />;
  } else if (!ready) {
    content = <BoxesSkeleton boxes={1} label="Loading your account" />;
  } else if (!user) {
    content = (
      <EmptyState icon="user" title="You are not signed in" message="Sign in to change your name, your privacy and more."
        action={<button type="button" className="btn btn--primary" onClick={() => signIn()}>Sign in with Discord</button>} />
    );
  } else if (!profile) {
    content = (
      <>
        <p className="notice notice--warn">Your account could not be loaded right now. Refresh the page to try again.</p>
        <button type="button" className="btn btn--ghost" onClick={() => signOut('local')}><Icon name="logout" size={15} /> Log out</button>
      </>
    );
  } else {
    content = (
      <div className="account-layout">
        <nav className="account-nav" aria-label="Account settings">
          {TABS.map(([id, icon, label]) => (
            <button key={id} type="button" className={tab === id ? 'is-active' : ''} aria-current={tab === id ? 'page' : undefined}
              onClick={() => setParams(id === 'profile' ? {} : { tab: id }, { replace: true, state: { preserveScroll: true } })}><Icon name={icon} size={18} /> {label}</button>
          ))}
        </nav>
        <div className="account-panel">
        {tab === 'profile' ? <ProfileTab profile={profile} save={save} /> : null}
        {tab === 'privacy' ? (
          <Section id="privacy" icon="eye" title="What others see" note="Changes are saved right away.">
            <Switches rows={PRIVACY.filter(([key]) => key !== 'show_activity' || key in profile)} profile={profile} save={save} />
          </Section>
        ) : null}
        {tab === 'notifications' ? (
          <Section id="notify" icon="bell" title="Tell me when my contribution is…" note="These arrive under the bell at the top of the site.">
            <Switches rows={NOTIFY} profile={profile} save={save} />
          </Section>
        ) : null}
        {tab === 'security' ? <SecurityTab user={user} profile={profile} signOut={signOut} /> : null}
        {tab === 'data' ? <DataTab user={user} profile={profile} signOut={signOut} /> : null}
        </div>
      </div>
    );
  }

  return (
    <PageContainer className="settings-page account-page">
      <h1>Account</h1>
      {content}
    </PageContainer>
  );
}
