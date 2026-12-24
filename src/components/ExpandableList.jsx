// The first rows of a list, and an arrow that slides the rest open.
import { useId, useState } from 'react';
import Icon from './Icon.jsx';

export default function ExpandableList({ rows, first = 3, noun = 'contributions' }) {
  const [expanded, setExpanded] = useState(false);
  const moreId = useId();
  const hidden = rows.slice(first);
  return (
    <div className={`recent-feed${expanded ? ' is-open' : ''}`}>
      <ul className="recent-list">{rows.slice(0, first)}</ul>
      {hidden.length ? (
        <>
          <div className="recent-feed__more" id={moreId}>
            <ul className="recent-list">{hidden}</ul>
          </div>
          <button
            type="button"
            className="recent-feed__toggle"
            aria-expanded={expanded}
            aria-controls={moreId}
            aria-label={expanded ? `Show fewer ${noun}` : `Show ${hidden.length} more ${noun}`}
            onClick={() => setExpanded((open) => !open)}
          >
            <Icon name="chevronDown" size={26} />
          </button>
        </>
      ) : null}
    </div>
  );
}
