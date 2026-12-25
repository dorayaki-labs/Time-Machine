// A select in the site's own look. The list grows open from the box while its
// lines fade in. The focus stays on the box, so it works with the
// keyboard like a normal select: arrows, Home, End, Enter, Escape, or typing.
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Icon from './Icon.jsx';

const CLOSE_MS = 170;
const GAP = 6;
const MAX_HEIGHT = 330;

export default function Dropdown({ id, value, options, onChange, label, icon = null, className = '' }) {
  const [state, setState] = useState('closed'); // closed | open | closing
  const [active, setActive] = useState(0);
  const [place, setPlace] = useState(null);
  const box = useRef(null);
  const list = useRef(null);
  const typed = useRef({ text: '', at: 0 });
  const listId = useId();
  const chosen = Math.max(0, options.findIndex((o) => o.value === value));

  const position = useCallback(() => {
    const r = box.current?.getBoundingClientRect();
    if (!r || !list.current) return;
    const natural = list.current.querySelector('ul').scrollHeight + 2;
    const below = window.innerHeight - r.bottom - GAP - 8;
    const above = r.top - GAP - 8;
    const up = below < Math.min(natural, 200) && above > below;
    const height = Math.min(natural, MAX_HEIGHT, Math.max(up ? above : below, 120));
    setPlace({ up, style: { left: r.left, width: r.width, '--drop-height': `${height}px`, ...(up ? { bottom: window.innerHeight - r.top + GAP } : { top: r.bottom + GAP }) } });
  }, []);

  /* Moves only the list itself. scrollIntoView would also scroll whatever is
     around it, in the middle of the opening animation. */
  const reveal = (i) => {
    const lines = list.current?.querySelector('ul');
    const line = lines?.children[i];
    if (!line) return;
    if (line.offsetTop < lines.scrollTop) lines.scrollTop = line.offsetTop - 5;
    else if (line.offsetTop + line.offsetHeight > lines.scrollTop + lines.clientHeight) lines.scrollTop = line.offsetTop + line.offsetHeight - lines.clientHeight + 5;
  };
  const move = (i) => { setActive(i); reveal(i); };

  const open = () => { setActive(chosen); setPlace(null); setState('open'); };
  const close = useCallback(() => setState((s) => (s === 'open' ? 'closing' : s)), []);
  const pick = (i) => { if (options[i] && options[i].value !== value) onChange(options[i].value); close(); };

  // The list lives in <body>, so no panel around the box can cut it off.
  useLayoutEffect(() => { if (state === 'open') position(); }, [state, position]);
  useLayoutEffect(() => { if (state === 'open' && place) reveal(active); }, [state, Boolean(place)]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (state === 'closing') { const timer = setTimeout(() => setState('closed'), CLOSE_MS); return () => clearTimeout(timer); }
    if (state !== 'open') return undefined;
    const outside = (e) => { if (!box.current?.contains(e.target) && !list.current?.contains(e.target)) close(); };
    const follow = (e) => { if (e.type === 'resize' || !list.current?.contains(e.target)) position(); };
    document.addEventListener('pointerdown', outside);
    window.addEventListener('scroll', follow, true);
    window.addEventListener('resize', follow);
    return () => {
      document.removeEventListener('pointerdown', outside);
      window.removeEventListener('scroll', follow, true);
      window.removeEventListener('resize', follow);
    };
  }, [state, close, position]);

  const onKeyDown = (e) => {
    const isOpen = state === 'open';
    const go = (i) => { e.preventDefault(); if (!isOpen) open(); else move(Math.max(0, Math.min(options.length - 1, i))); };
    if (e.key === 'ArrowDown') go(active + 1);
    else if (e.key === 'ArrowUp') go(active - 1);
    else if (e.key === 'Home' && isOpen) go(0);
    else if (e.key === 'End' && isOpen) go(options.length - 1);
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (isOpen) pick(active); else open(); }
    else if (e.key === 'Escape' && isOpen) { e.preventDefault(); e.stopPropagation(); close(); }
    else if (e.key === 'Tab') close();
    else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      const now = Date.now();
      typed.current = { text: (now - typed.current.at < 700 ? typed.current.text : '') + e.key.toLowerCase(), at: now };
      const found = options.findIndex((o) => o.label.toLowerCase().startsWith(typed.current.text));
      if (found >= 0) { if (!isOpen) open(); move(found); }
    }
  };

  return (
    <div className={`dropdown${state === 'open' ? ' is-open' : ''} ${className}`}>
      <button
        ref={box} id={id} type="button" className="dropdown__box" role="combobox" aria-label={label} aria-haspopup="listbox"
        aria-expanded={state === 'open'} aria-controls={listId} aria-activedescendant={state === 'open' ? `${listId}-${active}` : undefined}
        onClick={() => (state === 'open' ? close() : open())} onKeyDown={onKeyDown}
      >
        {icon}
        <span className="dropdown__value">{options[chosen]?.label}</span>
        <Icon name="chevronDown" size={18} className="dropdown__chev" />
      </button>
      {state === 'closed' ? null : createPortal(
        <div ref={list} className={`dropdown__list${place ? ' is-placed' : ''}${place?.up ? ' is-up' : ''}${state === 'closing' ? ' is-closing' : ''}`} style={place?.style}>
          <div className="dropdown__panel">
          <ul id={listId} role="listbox" aria-label={label}>
            {options.map((o, i) => (
              <li
                key={o.value} id={`${listId}-${i}`} role="option" aria-selected={i === chosen} className={i === active ? 'is-active' : ''}
                onPointerDown={(e) => e.preventDefault()} onPointerMove={() => setActive(i)} onClick={() => pick(i)}
              >
                <span>{o.label}</span>
                {i === chosen ? <Icon name="check" size={16} /> : null}
              </li>
            ))}
          </ul>
          </div>
        </div>,
        document.body,
      )}
    </div>
  );
}
