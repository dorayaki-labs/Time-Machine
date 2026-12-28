// Privacy Policy. It describes what the code actually does: update it whenever
// sign-in, storage, hosting or third-party services change.

import { Link } from 'react-router-dom';
import PageContainer from '@/components/PageContainer.jsx';
import Icon from '@/components/Icon.jsx';
import useDocumentTitle from '@/hooks/useDocumentTitle.js';
import { DISCORD_INVITE_URL } from '@/components/DiscordMark.jsx';

// Forwarded to the owners' shared inbox by Cloudflare Email Routing.
const CONTACT_EMAIL = 'support@timemachine.website';

const SHORT = [
  ['eyeOff', 'No ads, no trackers', 'We do not run advertising or analytics.'],
  ['film', 'No video hosted', 'Viewing sources are added by volunteers.'],
  ['user', 'No account needed', 'Read the whole archive without signing in.'],
  ['trash', 'You can leave', 'Delete your account in the settings at any time.'],
];

// [icon, id, question, points]
const SECTIONS = [
  ['user', 'who', 'Who is responsible?', [
    'Time Machine is a non-commercial fan archive, run by its creator and owner, piesimp, and co-owner, sneykk, with help from volunteers.',
    'The owners are jointly responsible for the personal data described on this page.',
  ]],
  ['eye', 'browsing', 'What if I just browse?', [
    'You can read the archive without signing in.',
    'We do not run advertising or analytics trackers.',
    'Our hosting provider, Cloudflare, processes technical data, such as your IP address and browser details, to deliver and protect the site.',
  ]],
  ['logout', 'signin', 'What happens when I sign in?', [
    'Discord shares your account ID, username, display name, avatar and email address.',
    'We never receive your Discord password.',
    'We use this to create your account, keep you signed in, credit your contributions and keep the archive safe.',
    'Accounts are stored with Supabase, our database and sign-in provider.',
  ]],
  ['lines', 'activity', 'What do you keep about me?', [
    'Your contributions, what you typed in them, and their review history.',
    'Your role, notifications and site settings (such as the top bar order).',
    'A log of changes and staff actions.',
    'If your account is banned: the ban, its reason and date.',
  ]],
  ['stats', 'public', 'What can others see?', [
    'If you have contributed or are staff, you have a public profile with your username, display name, avatar, role, join date and, if you write one, a short bio.',
    'Your contributions and your activity only show on that page if you turn that on. The contribution log and the archive pages do name who contributed.',
    'Under Settings, Account, Privacy you can hide your name in the log, your picture and your join date.',
    'Your email address and Discord ID are not shown on your profile.',
    'Accepted changes are saved to a public repository on GitHub, and the change description can include your display name. That history is public and may be copied by others.',
    'Staff are notified about submissions and moderation actions through private Discord channels.',
  ]],
  ['settings', 'storage', 'What is saved in my browser?', [
    'We use local and session storage to keep you signed in.',
    'It also remembers your settings, themes, drafts and which notices you have seen.',
    'We do not use it for advertising. You can clear it in your browser at any time.',
  ]],
  ['play', 'video', 'Do you host the videos?', [
    'No. Time Machine hosts no video or stream itself.',
    'All viewing sources are added by volunteers and are played or linked from other services, which are responsible for what they host.',
  ]],
  ['external', 'services', 'Which other services are used?', [
    'Pages can load images, data or video players from GitHub, Postimages, ImgBB, YouTube, Vimeo, Bilibili, Dailymotion, Google Drive, the Internet Archive and others.',
    'Those services receive technical data, such as your IP address, when their content loads. They follow their own privacy policies.',
    'Pictures that staff upload are stored with ImgBB and get a public link.',
    'Some of these providers, including ours, may process data outside the European Economic Area.',
  ]],
  ['check', 'why', 'Why are you allowed to use my data?', [
    'To provide the account and contribution features you ask for (performance of a contract).',
    'To protect the archive, moderate it and keep an accurate record of its history (our legitimate interests).',
  ]],
  ['clock', 'keep', 'How long do you keep it?', [
    'Account data is kept while your account exists.',
    'You can delete it yourself under Settings, Account, Your data. We then remove your name, picture, bio, settings and notifications, and your contributions read "Deleted account".',
    'Some records, such as accepted contributions, audit logs or bans, may be kept where needed to protect the archive. Entries in the public GitHub history may remain.',
  ]],
  ['shield', 'rights', 'What are my rights?', [
    'You can ask to see, correct, delete, restrict or receive a copy of your data. Most of that you can do yourself in the account settings.',
    'You can object to how we use it.',
    'You can also complain to your local data protection authority.',
  ]],
  ['alert', 'age', 'Is there an age limit?', [
    'Signing in needs a Discord account, so you must meet the minimum age Discord sets for your country.',
    'If the law where you live requires a parent’s permission to use this site, please get it first.',
  ]],
  ['edit', 'changes', 'Will this page change?', [
    'If how we handle data changes, we will update this page and the date at the top.',
  ]],
];

export default function Privacy() {
  useDocumentTitle('Privacy Policy');
  return (
    <PageContainer narrow>
      <div className="privacy">
        <header className="page-opening">
          <p className="eyebrow">Last updated 27 December 2026</p>
          <h1>Privacy Policy</h1>
          <p className="page-opening__lead">What Time Machine collects, why, and what you can do about it.</p>
        </header>

        <ul className="privacy__short" aria-label="The short version">
          {SHORT.map(([icon, title, text]) => (
            <li key={title}>
              <Icon name={icon} size={22} />
              <strong>{title}</strong>
              <span>{text}</span>
            </li>
          ))}
        </ul>

        {SECTIONS.map(([icon, id, title, points]) => (
          <section key={id} id={id} className="privacy__section">
            <span className="privacy__icon" aria-hidden="true"><Icon name={icon} size={20} /></span>
            <div>
              <h2>{title}</h2>
              <ul>{points.map((text) => <li key={text}>{text}</li>)}</ul>
            </div>
          </section>
        ))}

        <section className="privacy__contact">
          <h2>Questions?</h2>
          <p>Write to <a className="text-link" href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> or talk to the staff on Discord.</p>
          <div className="btn-row">
            <a className="btn btn--primary" href={`mailto:${CONTACT_EMAIL}`}>Email us</a>
            <a className="btn btn--ghost" href={DISCORD_INVITE_URL} target="_blank" rel="noreferrer noopener">Our Discord</a>
            <Link to="/about" className="btn btn--ghost">About the project</Link>
          </div>
        </section>
      </div>
    </PageContainer>
  );
}
