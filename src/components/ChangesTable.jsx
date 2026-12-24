import { fmtChangeValue } from '@/lib/diff.js';

/** Field by field, what a change replaces. */
export default function ChangesTable({ changes, empty = 'No field-level changes recorded.' }) {
  if (!changes?.length) return <p className="muted small">{empty}</p>;
  return (
    <table className="changes-table">
      <thead><tr><th>Field</th><th>Before</th><th>After</th></tr></thead>
      <tbody>
        {changes.map((c, i) => (
          <tr key={i}>
            <td className="mono">{c.field}</td>
            <td className="mono">{fmtChangeValue(c.before)}</td>
            <td className="mono">{fmtChangeValue(c.after)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
