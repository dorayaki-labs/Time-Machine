// What is playing, for the whole site. The player itself (PlayerHost.jsx)
// lives outside the pages, so changing pages never reloads the video. A page
// that shows it only offers a place for it: its slot.
import { useSyncExternalStore } from 'react';

let state = { playing: null, slot: null };
const listeners = new Set();
const set = (next) => { state = { ...state, ...next }; listeners.forEach((listener) => listener()); };
const subscribe = (listener) => { listeners.add(listener); return () => listeners.delete(listener); };

let plays = 0;
let frame = null; // the player's element
let seen = null; // where the player was on screen when its slot last changed

/** `playing` is { id, entryId, title, source, index, back, expand }. */
export const usePlayer = () => useSyncExternalStore(subscribe, () => state);

export const play = (what) => { plays += 1; set({ playing: { ...what, id: plays } }); };
export const stop = () => set({ playing: null });
/** Where "back to the episode" goes; follows the segment being read. */
export const setBack = (back) => { if (state.playing && state.playing.back !== back) set({ playing: { ...state.playing, back } }); };

let grow = null;
/** Fills the window with the player; PlayerHost says how. */
export const expand = () => grow?.();
export const setExpand = (open) => { grow = open; };

export const setFrame = (element) => { frame = element; };
const look = () => { seen = frame?.getBoundingClientRect() ?? null; };
/** The last place on screen, once: the start of the glide to the next one. */
export const takeSeen = () => { const rect = seen; seen = null; return rect; };

export const attachSlot = (slot) => { look(); set({ slot }); };
/** Called while the old page is still there, so it can still be measured. */
export const detachSlot = (slot) => { if (state.slot === slot) { look(); set({ slot: null }); } };
