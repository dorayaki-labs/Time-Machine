// Segments (stories) inside the "Missing episode" form.

/** Sets a value by path ("segments.0.title.en") without touching the original. */
export function setPath(source, path, value) {
  const [key, ...rest] = String(path).split('.');
  const copy = Array.isArray(source) ? [...source] : { ...source };
  copy[key] = rest.length ? setPath(source?.[key] ?? {}, rest.join('.'), value) : value;
  return copy;
}

/** The segments that count: a movie never has any. */
export const segmentsOf = (values) => (values?.version !== 'movie' && Array.isArray(values?.segments) ? values.segments : []);

export const segmentName = (segment) => String(segment?.title?.en || segment?.title?.ja || '').trim();

/** What is sent: with segments every story names itself, so there is no title. */
export function withSegments(values) {
  const { segments: _drop, ...rest } = values;
  const segments = segmentsOf(values);
  if (!segments.length) return rest;
  const { title: _title, ...answers } = rest;
  const id = `${values.version || 'anime'}-${String(values.number || '').trim().padStart(4, '0')}`;
  return {
    ...answers,
    segments: segments.map((segment, i) => ({ ...segment, id: `${id}-${String(i + 1).padStart(2, '0')}`, segmentNumber: i + 1 })),
  };
}
