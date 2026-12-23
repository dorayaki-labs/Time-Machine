import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Link, NavLink } from 'react-router-dom';
import Icon from './Icon.jsx';
import DiscordMark, { DISCORD_INVITE_URL } from './DiscordMark.jsx';
import { useAppSettings } from '@/hooks/useAppSettings.jsx';
import { orderedNavItems } from '@/lib/appSettings.js';
import { LOGO } from '@/config.js';

/* The full navigation as a solid drawer that slides in from the left. Every
   destination appears here in the order the desktop bar uses; Settings and
   Customize stay pinned at the foot. The same Settings that shape the desktop
   bar apply here: order, hidden buttons and the "coming soon" chips.
   Rendered into <body>: some themes blur the header, and a blurred parent
   would trap a fixed drawer inside the bar. */
export default function MobileNavigation({ open, onClose }) {
  const { settings } = useAppSettings();
  const items = orderedNavItems(settings).filter((item) => !item.hidden);
  const closeRef = useRef(null);
  useEffect(() => { if (open) closeRef.current?.focus({ preventScroll: true }); }, [open]);

  return createPortal(
    <div className={`drawer${open ? ' is-open' : ''}`} inert={!open}>
      <div className="drawer__scrim" onClick={onClose} />
      <nav id="mobile-nav" className="drawer__panel" aria-label="Main menu">
        <div className="drawer__head">
          <Link to="/" onClick={onClose} aria-label="Time Machine, home"><img src={LOGO} alt="" width="126" height="34" /></Link>
          <button type="button" className="icon-btn" ref={closeRef} onClick={onClose} aria-label="Close menu"><Icon name="close" size={20} /></button>
        </div>
        <ul className="drawer__list">
          {items.map((item) => (
            <li key={item.to}>
              <NavLink to={item.to} end={item.end} onClick={onClose} className={({ isActive }) => `drawer__link${isActive ? ' is-active' : ''}`}>
                <span>{item.label}</span>
                {item.soon && settings.showSoonBadges ? <span className="chip chip--mono">Soon</span> : null}
              </NavLink>
            </li>
          ))}
        </ul>
        <div className="drawer__foot">
          {settings.showDiscordButton ? (
            <a href={DISCORD_INVITE_URL} target="_blank" rel="noopener noreferrer" onClick={onClose} className="drawer__link"><span><DiscordMark size={18} /> Discord</span></a>
          ) : null}
          <NavLink to="/settings" onClick={onClose} className="drawer__link"><span><Icon name="settings" size={18} /> Settings</span></NavLink>
          <Link to="/customize" onClick={onClose} className="btn btn--primary"><Icon name="palette" size={18} /> Customize</Link>
        </div>
      </nav>
    </div>,
    document.body,
  );
}
