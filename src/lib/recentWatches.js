// The last entries a signed-in person opened a source of, kept in this browser
// only. Just visiting a page is never recorded.
const LIMIT = 8;
const keyFor = (userId) => `tm-watched-${userId}`;

export function readWatches(userId) {
  try {
    const ids = JSON.parse(localStorage.getItem(keyFor(userId)) ?? '[]');
    return Array.isArray(ids) ? ids.filter((id) => typeof id === 'string') : [];
  } catch { return []; }
}

export function recordWatch(userId, entryId) {
  try {
    const ids = [entryId, ...readWatches(userId).filter((id) => id !== entryId)].slice(0, LIMIT);
    localStorage.setItem(keyFor(userId), JSON.stringify(ids));
  } catch { /* private mode: the row simply stays empty */ }
}
