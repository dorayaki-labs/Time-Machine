// A contributor's public profile (/{username}). Public data only, exactly
// what the public_profiles and public_log views serve: identity (avatar,
// display name, username, role, member since), contribution tallies, the
// activity calendar and their contribution history with statuses. Private
// things (review reasons, payloads, drafts) stay behind the sign-in.
//
// Route safety: profiles live under the dedicated /account/ prefix, so an
// archive path can never be mistaken for a username and vice versa. The
// reserved list below stays as a second guard (it also blocks /account/…
// slugs that should never resolve, like "signin").

import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import PageContainer from '@/components/PageContainer.jsx';
import EmptyState from '@/components/EmptyState.jsx';
import Avatar from '@/components/Avatar.jsx';
import Icon from '@/components/Icon.jsx';
import RoleBadge from '@/components/RoleBadge.jsx';
import ContributionCalendar from '@/components/ContributionCalendar.jsx';
import ArchiveImpact from '@/components/ArchiveImpact.jsx';
import { ActivitySkeleton, Bone, HeaderSkeleton, HistorySkeleton } from '@/components/ProfileSkeleton.jsx';
import ContributionModal, { submissionView } from '@/components/ContributionModal.jsx';
import NotFound from './NotFound.jsx';
import useDocumentTitle from '@/hooks/useDocumentTitle.js';
import { useAuth } from '@/hooks/useAuth.jsx';
import { fetchPublicProfile, fetchPublicActivity, fetchPublicContributions } from '@/lib/profiles.js';
import { tallyContributions, activityByDay } from '@/lib/profileStats.js';
import { fmtDate } from '@/lib/activity.js';
import { STATUS_LABELS } from '@/lib/stats.js';

// Route segments that must never resolve to a profile page. Everything here
// is either a live route or one on the roadmap; usernames live in their own
// namespace (Discord's), but this keeps the URL space unambiguous.
export const RESERVED_USERNAMES = new Set([
  'anime', 'movies', 'manga', 'characters', 'gadgets', 'historical',
  'search', 'about', 'credits', 'customize', 'contribute', 'stats', 'log',
  'play', 'settings', 'account', 'staff', 'owner', 'assets', 'api',
  'admin', 'login', 'logout', 'signin', 'signup', 'register', 'u', 'user',
  'public', 'static', 'archive', 'data', 'fonts', 'menu-images',
]);

function StatTile({ value, label, tone }) {
  return (
    <div className={`stat-card profile-stat${tone ? ` profile-stat--${tone}` : ''}`}>
      <span className="stat-card__value">{value}</span>
      <span className="stat-card__label">{label}</span>
    </div>
  );
}

export default function PublicProfile() {
  const { username } = useParams();
  const { backendConfigured, user } = useAuth();
  const [profile, setProfile] = useState(undefined); // undefined = loading, null = missing
  const [rows, setRows] = useState(null);
  const [done, setDone] = useState(null); // what the calendar and the percentage count
  const [error, setError] = useState(null);
  const [selected, setSelected] = useState(null);

  useDocumentTitle(profile ? `${profile.display_name} (@${profile.username}) · Contributor` : 'Contributor profile');

  useEffect(() => {
    let active = true;
    setProfile(undefined); setRows(null); setDone(null); setError(null); setSelected(null);
    if (!backendConfigured || !username || RESERVED_USERNAMES.has(username.toLowerCase())) {
      setProfile(null);
      return undefined;
    }
    fetchPublicProfile(username)
      .then((found) => {
        if (!active) return;
        setProfile(found);
        const failed = (err) => active && setError(err.message);
        if (found?.show_contributions) fetchPublicContributions(found.id).then((history) => active && setRows(history ?? [])).catch(failed);
        if (found?.show_activity) fetchPublicActivity(found.id).then((days) => active && setDone(days)).catch(failed);
      })
      .catch((err) => active && (setProfile(null), setError(err.message)));
    return () => { active = false; };
  }, [username, backendConfigured]);

  const activity = useMemo(() => activityByDay(done ?? rows ?? []), [done, rows]);

  if (!backendConfigured) {
    return (
      <PageContainer>
        <div className="page-opening"><h1>Contributor profile</h1></div>
        <EmptyState icon="user" title="The contribution backend is not connected yet">
          <p>Contributor profiles appear automatically once the backend is configured.</p>
        </EmptyState>
      </PageContainer>
    );
  }

  if (profile === undefined) return <PageContainer className="my-profile"><HeaderSkeleton /></PageContainer>;

  if (!profile) {
    return (
      <NotFound
        title="No contributor by that name"
        message={username
          ? `@${username} has no public profile. Either the username is unknown, or the account hasn't contributed yet.`
          : 'This profile could not be found.'}
      />
    );
  }

  const own = user?.id === profile.id;
  const count = tallyContributions(rows ?? []);
  const tally = rows === null && !error ? { submitted: <Bone w="1.6em" h="0.9em" />, accepted: <Bone w="1.6em" h="0.9em" />, pending: <Bone w="1em" h="0.9em" />, declined: <Bone w="1em" h="0.9em" /> } : count;
  const activityLoading = !error && (profile.show_activity ? !done : !rows);

  return (
    <PageContainer className="my-profile">
      <div className={`profile-header${own ? ' profile-header--own' : ''}`}>
        <Avatar name={profile.display_name} url={profile.avatar_url} size={72} />
        <div className="profile-header__main">
          <h1 className="profile-header__name">
            {profile.display_name}
            <RoleBadge role={profile.role} showMember />
          </h1>
          <p className="profile-header__handle mono">@{profile.username}</p>
          {profile.created_at ? <p className="profile-header__meta muted">
            <Icon name="clock" size={13} /> Contributor since {fmtDate(profile.created_at)}
          </p> : null}
          {profile.bio ? <p className="profile-header__bio">{profile.bio}</p> : null}
        </div>
        {own ? <Link to="/settings/account" className="btn btn--ghost btn--sm profile-header__action"><Icon name="edit" size={15} /> Edit profile</Link> : null}
      </div>

      {error ? <p className="notice notice--warn">Part of the profile did not load ({error}).</p> : null}

      {profile.show_contributions ? <>
      <div className="stats-grid profile-stats">
        <StatTile value={tally.submitted} label="contributions submitted" />
        <StatTile value={tally.accepted} label="accepted" tone="accepted" />
        <StatTile value={tally.pending} label="pending review" tone="pending" />
        <StatTile value={tally.declined} label="declined" tone="declined" />
      </div>
      </> : null}

      {profile.show_contributions || profile.show_activity ? (
        <section className="detail-section" aria-labelledby="profile-activity-title">
          <header className="detail-section__head">
            <h2 id="profile-activity-title">Activity</h2>
            <span className="detail-section__aside muted small">contributions per day</span>
          </header>
          {activityLoading ? <ActivitySkeleton impact={profile.show_activity} /> : (
            <div className="profile-activity">
              <ContributionCalendar activity={activity} />
              {done ? <ArchiveImpact own={own} rows={done} activity={activity} /> : null}
            </div>
          )}
        </section>
      ) : null}

      {profile.show_contributions ? (
      <section className="detail-section profile-history" aria-labelledby="profile-history-title">
        <header className="detail-section__head">
          <h2 id="profile-history-title">Contributions</h2>
          <span className="detail-section__aside muted small">{rows === null ? '…' : `${rows.length} shown`}</span>
        </header>
        {rows === null ? (error ? null : <HistorySkeleton />) : rows.length === 0 ? (
          <p className="muted">No contributions yet.</p>
        ) : (
          <ul className="log-list" style={{ listStyle: 'none' }}>
            {rows.map((row) => (
              <li key={row.number}>
                <button type="button" className="log-item log-item--clickable" onClick={() => setSelected(submissionView(row))}>
                  <span className="log-item__num">#{row.number}</span>
                  <span className="log-item__title">{row.title}</span>
                  <span className={`chip chip--${row.status}`}>{STATUS_LABELS[row.status]}</span>
                  <span className="log-item__meta">{fmtDate(row.submitted_at)}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
      ) : (
        <EmptyState icon="eyeOff" title={own ? 'Others cannot see your contributions' : 'Contributions are private'}
          message={own
            ? <>You can show them in your <Link className="text-link" to="/settings/account?tab=privacy">privacy settings</Link>.</>
            : `${profile.display_name} keeps their contributions to themselves.`} />
      )}

      {selected ? (
        <ContributionModal
          row={{
            ...selected,
            contributor: { name: profile.display_name, avatar: profile.avatar_url },
          }}
          onClose={() => setSelected(null)}
        />
      ) : null}
    </PageContainer>
  );
}
