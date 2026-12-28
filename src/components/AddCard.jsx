// The hollow card at the end of a catalogue: suggests an entry the archive
// does not have yet. It never changes one that exists.
import { AddEntryDialog } from '@/pages/later.js';
import { Suspense, useState } from 'react';
import Icon from './Icon.jsx';
import { NOUNS } from '@/lib/newEntries.js';

/** `query` is a search that found nothing: it becomes the name (or the number). */
export default function AddCard({ entityType, seriesId = null, query = '' }) {
  const [round, setRound] = useState(0); // 0 is closed; "Add another" starts a fresh one
  const wanted = String(query ?? '').trim();
  return (
    <>
      <button type="button" className={`add-card add-card--${entityType}`} aria-haspopup="dialog" onClick={() => setRound(1)}>
        <span className="add-card__title"><Icon name="plus" size={22} /><span>{wanted ? <>Add “{wanted}”</> : 'Add'}</span></span>
        <span className="add-card__hint">Suggest a new {NOUNS[entityType]}</span>
      </button>
      {round ? (
        <Suspense fallback={null}><AddEntryDialog key={round} entityType={entityType} seriesId={seriesId} query={round === 1 ? wanted : ''}
          onAnother={() => setRound(round + 1)} onClose={() => setRound(0)} /></Suspense>
      ) : null}
    </>
  );
}
