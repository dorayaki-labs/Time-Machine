// Naming rules for entries that do not exist yet. Pure, and used by the server
// as well as the site, so both always agree on what counts as "already there".

/** Compares names loosely: case, spaces and punctuation do not matter. */
export const nameKey = (value) => String(value ?? '').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');

const PREFIX = { character: 'char', gadget: 'gadget' };

/** "Dress-up Camera" -> "gadget-dress-up-camera". Null when nothing is left to use. */
export function newEntityId(entityType, name) {
  const slug = String(name ?? '').normalize('NFKD').replace(/[\u0300-\u036f'’]/g, '').toLowerCase()
    .replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').slice(0, 51).replace(/^-+/, '').slice(0, 50).replace(/-+$/, '');
  return slug && PREFIX[entityType] ? `${PREFIX[entityType]}-${slug}` : null;
}

/** The record that already goes by one of these names (English, Japanese or alias), or null. */
export function findTwin(list, record) {
  const wanted = new Set([record?.name?.en, record?.name?.ja].map(nameKey).filter(Boolean));
  if (!wanted.size) return null;
  return (list ?? []).find((item) => [item?.name?.en, item?.name?.ja, ...(Array.isArray(item?.aliases) ? item.aliases : [])]
    .some((name) => wanted.has(nameKey(name)))) ?? null;
}
