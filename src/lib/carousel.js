/** Shortest way from one slide to another on a loop: negative is backwards. */
export function shortestStep(from, to, count) {
  const forward = (((to - from) % count) + count) % count;
  return forward > count / 2 ? forward - count : forward;
}

/** Which picture an endless position shows: -1 is the last one, `count` the first. */
export const pictureAt = (position, count) => ((position % count) + count) % count;

/** The positions to draw while the strip travels, with `spare` on both sides. */
export function positionsBetween(from, to, spare = 2) {
  const start = Math.min(from, to) - spare;
  return Array.from({ length: Math.abs(to - from) + 2 * spare + 1 }, (_, i) => start + i);
}
