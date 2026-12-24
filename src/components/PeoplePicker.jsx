// Picks characters or gadgets by name and picture. The record itself only stores
// their ids, which nobody should have to know by heart.
import { useId, useMemo, useRef, useState } from 'react';
import Icon from './Icon.jsx';
import { getCharacter, getCharacters, getGadget, getGadgets } from '@/lib/catalog.js';

const plain = (value) => String(value ?? '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const nameOf = (item) => item?.name?.en || item?.name?.ja || item?.id;

function Face({ item, kind }) {
  const [failed, setFailed] = useState(false);
  const url = item?.image?.url;
  return (
    <span className={`picker__face picker__face--${kind}`} aria-hidden="true">
      {url && !failed ? <img src={url} alt="" loading="lazy" onError={() => setFailed(true)} /> : <Icon name={kind === 'gadget' ? 'gadget' : 'user'} size={15} />}
    </span>
  );
}

/** Matching records, the ones whose name starts with the search first. */
function search(items, query) {
  const wanted = plain(query).trim();
  if (!wanted) return items;
  const rank = (item) => {
    const names = [item.name?.en, item.name?.ja, ...(item.aliases ?? []), item.id].map(plain);
    if (names.some((n) => n.startsWith(wanted))) return 0;
    if (names.some((n) => n.split(/[\s-]+/).some((word) => word.startsWith(wanted)))) return 1;
    return names.some((n) => n.includes(wanted)) ? 2 : 3;
  };
  return items.map((item) => [rank(item), item]).filter(([r]) => r < 3).sort((a, b) => a[0] - b[0]).map(([, item]) => item);
}

/**
 * `ids` is the list of chosen ids. With `single` there is at most one, and the
 * search box makes room for it.
 */
export default function PeoplePicker({ kind, ids = [], onChange, single = false, inputId, label }) {
  const listId = useId();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const input = useRef(null);
  const find = kind === 'gadget' ? getGadget : getCharacter;

  const options = useMemo(() => {
    const all = (kind === 'gadget' ? getGadgets() : getCharacters()).filter((item) => !ids.includes(item.id));
    const found = search(all, query);
    // An id that has no page yet can still be used, as before.
    const typed = query.trim().toLowerCase();
    if (/^(char|gadget)-[a-z0-9-]+$/.test(typed) && typed.startsWith(kind === 'gadget' ? 'gadget-' : 'char-') && !find(typed) && !ids.includes(typed)) return [...found, { id: typed, unknown: true }];
    return found;
  }, [kind, ids, query, find]);
  // Nothing left to offer, because the one searched for is in the list already.
  const added = !options.length && query.trim() ? search(ids.map(find).filter(Boolean), query)[0] : null;
  const current = Math.min(active, options.length - 1);

  const pick = (item) => {
    if (!item) return;
    onChange(single ? [item.id] : [...ids, item.id]);
    setQuery('');
    setActive(0);
    if (single) setOpen(false);
    else input.current?.focus();
  };
  const move = (by) => {
    setOpen(true);
    if (!options.length) return;
    const next = (current + by + options.length) % options.length;
    setActive(next);
    document.getElementById(`${listId}-${next}`)?.scrollIntoView({ block: 'nearest' });
  };
  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); move(open ? 1 : 0); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); move(-1); }
    else if (e.key === 'Enter') { e.preventDefault(); if (open) pick(options[current]); }
    // Closes only the list, not the pop-up around it.
    else if (e.key === 'Escape' && open) { e.stopPropagation(); setOpen(false); }
    else if (e.key === 'Backspace' && !query && ids.length && !single) onChange(ids.slice(0, -1));
  };

  return (
    <div className={`picker${single ? ' picker--single' : ''}`}>
      {ids.length ? (
        <ul className="picker__chosen">
          {ids.map((id) => (
            <li key={id}>
              <Face item={find(id)} kind={kind} />
              <span title={id}>{nameOf(find(id)) ?? id}</span>
              <button type="button" aria-label={`Remove ${nameOf(find(id)) ?? id}`} onClick={() => { onChange(ids.filter((x) => x !== id)); }}><Icon name="close" size={12} /></button>
            </li>
          ))}
        </ul>
      ) : null}
      {single && ids.length ? null : (
        <div className="picker__search">
          <input
            ref={input} id={inputId} type="text" value={query} autoComplete="off" spellCheck={false}
            placeholder={kind === 'gadget' ? 'Search gadgets by name' : 'Search characters by name'}
            role="combobox" aria-label={label} aria-expanded={open} aria-controls={listId} aria-autocomplete="list"
            aria-activedescendant={open && options.length ? `${listId}-${current}` : undefined}
            onChange={(e) => { setQuery(e.target.value); setActive(0); setOpen(true); }}
            onFocus={() => setOpen(true)} onClick={() => setOpen(true)} onKeyDown={onKeyDown}
            onBlur={() => { setOpen(false); setQuery(''); }}
          />
          {open ? (
            <ul className="picker__list" id={listId} role="listbox" aria-label={label}>
              {options.map((item, i) => (
                // The search box keeps the focus, so choosing several is quick.
                <li key={item.id} id={`${listId}-${i}`} role="option" aria-selected={i === current} className={i === current ? 'is-active' : ''}
                  onMouseDown={(e) => e.preventDefault()} onMouseMove={() => setActive(i)} onClick={() => pick(item)}>
                  <Face item={item} kind={kind} />
                  <span>{item.unknown ? <>Use <span className="mono">{item.id}</span></> : nameOf(item)}</span>
                  <small lang={item.unknown ? undefined : 'ja'}>{item.unknown ? 'has no page yet' : item.name?.en ? item.name?.ja : null}</small>
                </li>
              ))}
              {options.length ? null : <li className="picker__none" onMouseDown={(e) => e.preventDefault()}>{added ? `${nameOf(added)} is already added` : query.trim() ? `No ${kind} with that name` : 'All of them are added'}</li>}
            </ul>
          ) : null}
        </div>
      )}
    </div>
  );
}
