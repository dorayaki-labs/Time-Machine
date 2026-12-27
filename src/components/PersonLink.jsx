// Somebody's name (and picture), opening their profile. Everywhere the site
// names a person it uses this. Without a username (someone who hides their
// name, or a deleted account) it is plain text.
//
// It stays clickable on top of a row that is a link or button itself: see
// .row-cover in community.css.

import { Link } from 'react-router-dom';
import Avatar from './Avatar.jsx';

export const profilePath = (username) => `/account/${encodeURIComponent(username)}`;

export default function PersonLink({ name, username, avatar, size = 0, fallback = 'A community member', className = '', onClick }) {
  const shown = name ?? fallback;
  const inner = <>{size ? <Avatar name={shown} url={avatar} size={size} /> : null}{size ? ' ' : null}<span>{shown}</span></>;
  return username
    ? <Link className={`person person--link ${className}`} to={profilePath(username)} onClick={onClick} title={`Open ${shown}'s profile`}>{inner}</Link>
    : <span className={`person ${className}`}>{inner}</span>;
}
