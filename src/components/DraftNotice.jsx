// Says that an unfinished edit was brought back, and offers a clean start.
const when = (at) => {
  const date = new Date(at);
  const time = date.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
  return date.toDateString() === new Date().toDateString() ? time : `${date.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}, ${time}`;
};

export default function DraftNotice({ restored, onStartOver }) {
  if (!restored) return null;
  return (
    <div className="notice draft-notice" role="status">
      <span>
        Your unsaved changes from {when(restored.at)} are back.
        {restored.clashes.length ? <> Someone else changed the same thing since then, so please check: <span className="mono">{restored.clashes.join(', ')}</span>.</> : null}
      </span>
      <button type="button" className="btn btn--ghost btn--sm" onClick={onStartOver}>Start over</button>
    </div>
  );
}
