// Packs the archive for the build (vite.config.js): every file as one, and the
// little that the cards need, which goes into the page itself.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { DATA_PATHS, INDEX_PATHS, mergeEntry, recordPath, SERIES } from '../src/lib/entries.js';

/** Leaves out what is empty. */
const lean = (object) => Object.fromEntries(Object.entries(object).filter(([, value]) => value !== undefined && value !== null && value !== ''));
const picture = (image) => { const url = typeof image === 'string' ? image : image?.url; return url ? { url } : undefined; };

function card(record, entry) {
  return lean({
    title: record.title, release: record.release, durationMinutes: record.durationMinutes, preservation: record.preservation, image: picture(record.image),
    segments: record.segments?.map((s) => lean({ id: s.id, title: s.title, image: picture(s.image) })),
    card: { availability: entry.availability, status: entry.status },
  });
}

const person = ({ id, name, aliases, description, category, image }) => lean({ id, name, aliases, description, category, image: picture(image) });

export function packArchive(root) {
  const read = (path) => JSON.parse(readFileSync(`${root}/public/${path}`, 'utf8'));
  const files = {};
  const cards = {};
  for (const path of [...Object.values(INDEX_PATHS), ...DATA_PATHS]) { files[path] = read(path); cards[path] = files[path]; }
  for (const path of ['data/characters.json', 'data/gadgets.json']) cards[path] = files[path].map(person);
  for (const [id, path] of Object.entries(INDEX_PATHS)) {
    for (const line of files[path].entries ?? []) {
      const file = recordPath(id, line);
      if (!existsSync(`${root}/public/${file}`)) continue;
      files[file] = read(file);
      cards[file] = card(files[file], mergeEntry(line, files[file], id, SERIES[id]));
    }
  }
  const commit = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
  return { commit, files, cards };
}
