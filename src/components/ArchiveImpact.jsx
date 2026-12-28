// The numbers beside the activity calendar: what someone's contributions added.
// `own` when it is the reader's own page.
import { useMemo } from 'react';
import { useCatalog } from '@/hooks/useCatalog.jsx';
import { getAllEntries, getCharacters, getGadgets, previewRecord } from '@/lib/catalog.js';
import { archiveImpact, percentText } from '@/lib/impact.js';

const days = (n) => `${n} ${n === 1 ? 'day' : 'days'}`;

export default function ArchiveImpact({ rows, activity, own = false }) {
  const catalog = useCatalog(); // counts again when the archive was reloaded
  const impact = useMemo(() => archiveImpact({
    rows, activity, catalogue: [...getAllEntries(), ...getCharacters(), ...getGadgets()], shape: previewRecord,
  }), [rows, activity, catalog]); // eslint-disable-line react-hooks/exhaustive-deps
  const most = impact.kinds[0]?.[1] ?? 1;
  const facts = [
    ['Entries improved', <>{impact.improved} <small>of {impact.entries}</small></>],
    ['Busiest day', impact.bestDay ? <>{impact.bestCount} <small>on {new Date(`${impact.bestDay}T00:00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}</small></> : 'None yet'],
    ['Longest streak', days(impact.longest)],
    ['Streak now', impact.current ? days(impact.current) : 'None'],
  ];
  return (
    <div className="impact">
      <div>
        <p className="impact__lead">Filled <strong>{percentText(impact.percent)}</strong> of the catalogue</p>
        <div className="completeness__bar"><span style={{ width: `${impact.filled ? Math.max(impact.percent, 1) : 0}%` }} /></div>
        <p className="impact__note">{own ? 'You filled in' : 'Filled in'} {impact.filled.toLocaleString()} of all {impact.total.toLocaleString()} details</p>
      </div>
      <dl className="impact__facts">{facts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
      <div className="impact__kinds">
        <h3>What you added</h3>
        {impact.kinds.length ? (
          <ul>
            {impact.kinds.slice(0, 6).map(([name, count]) => (
              <li key={name}><span>{name}</span><span className="impact__bar" aria-hidden="true"><i style={{ width: `${(count / most) * 100}%` }} /></span><b>{count}</b></li>
            ))}
          </ul>
        ) : <p className="muted">Once an edit that fills in something new is accepted, it shows up here.</p>}
      </div>
    </div>
  );
}
