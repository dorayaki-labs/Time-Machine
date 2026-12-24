// Shared by the contribute page and its pop-up.

/* Four plain starting points. Together they cover every contribution form. */
export const STARTS = [
  { id: 'missing', icon: 'archive', title: 'Something is missing', text: 'An episode, movie, character or gadget we do not have yet.', forms: ['missing-entry', 'character', 'gadget'] },
  { id: 'wrong', icon: 'alert', title: 'Something is wrong', text: 'A bad date, a typo in a title, or a video that will not play.', forms: ['metadata-correction', 'broken-source'] },
  { id: 'picture', icon: 'film', title: 'I have a picture', text: 'A cover or screenshots for an episode or movie.', forms: ['images'] },
  { id: 'watch', icon: 'play', title: 'I know where to watch', text: 'A video for an episode or movie, with its language and subtitles.', forms: ['source'] },
];

export const FORM_NAMES = {
  'missing-entry': 'Episode or movie',
  character: 'Character',
  gadget: 'Gadget',
  'metadata-correction': 'Wrong information',
  'broken-source': 'Broken video',
};

/* Detail pages deep-link here with ?entry=<id>; put it in the field the
   selected form actually uses. */
export function prefillEntry(categoryId, entryId) {
  const value = String(entryId ?? '').trim();
  if (!value) return null;
  if (categoryId === 'character') return { characterId: value };
  if (categoryId === 'gadget') return { gadgetId: value };
  return { entryId: value };
}

export const startFor = (formId) => STARTS.find((item) => item.forms.includes(formId)) ?? null;
export const choicesFor = (start) => start.forms.map((id) => ({ id, label: FORM_NAMES[id] }));

/* Unsent answers per form, kept in this browser until they are sent, so they
   survive closing the pop-up, a refresh and a power cut. The entry a link asked
   for is stored too: it fills the ID in once, then the typed answer wins. */
const KEY = 'tm-draft-forms';
const drafts = (() => { try { return JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { return {}; } })();
const typedIn = (value) => (Array.isArray(value) ? value.length > 0 : Boolean(value));
export const keepDraft = (formId, values, entryId = null) => {
  if (values && Object.values(values).some(typedIn)) drafts[formId] = { values, entryId };
  else delete drafts[formId];
  try { localStorage.setItem(KEY, JSON.stringify(drafts)); } catch { /* no room: they last until a refresh */ }
};
export const startingValues = (formId, entryId = null) => {
  const draft = drafts[formId];
  if (draft?.values && draft.entryId === entryId) return draft.values;
  return { ...draft?.values, ...prefillEntry(formId, entryId) };
};
