// Helpers for the theme studio: reading a built-in theme's colours, making a
// whole palette out of one colour, fixing text that is hard to read, and turning
// a theme into a short code that can be pasted in a chat.
import { COLOR_KEYS, THEME_FORMAT, SCHEMA_VERSION, contrastRatio, isValidColor, parseThemeFile } from './themeSchema.js';

const cache = new Map();

/** Every colour of a built-in theme, read from the stylesheet that defines it. */
export function basePalette(baseTheme) {
  if (cache.has(baseTheme)) return cache.get(baseTheme);
  const palette = {};
  const selector = new RegExp(`\\[data-theme=["']?${baseTheme}["']?\\](,|$)`);
  const readRules = (rules) => {
    for (const rule of rules) {
      if (!rule.style || !selector.test(rule.selectorText ?? '')) continue;
      for (const [key, { css }] of Object.entries(COLOR_KEYS)) {
        const value = rule.style.getPropertyValue(css).trim();
        if (isValidColor(value)) palette[key] ??= fullHex(value);
      }
    }
  };
  for (const sheet of document.styleSheets) {
    try { readRules(sheet.cssRules); } catch { /* a stylesheet from another site cannot be read */ }
  }
  if (palette.bg) cache.set(baseTheme, palette);
  return palette;
}

export const fullHex = (hex) => {
  const h = hex.trim().toLowerCase();
  return h.length === 4 ? `#${[...h.slice(1)].map((c) => c + c).join('')}` : h;
};

export function hexToHsl(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(fullHex(hex).slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b); const min = Math.min(r, g, b); const d = max - min;
  const l = (max + min) / 2;
  if (!d) return [0, 0, l * 100];
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [(h * 60 + 360) % 360, (d / (1 - Math.abs(2 * l - 1))) * 100, l * 100];
}

export function hslToHex(h, s, l) {
  const a = (s / 100) * Math.min(l / 100, 1 - l / 100);
  const part = (n) => {
    const k = (n + h / 30) % 12;
    return Math.round(255 * (l / 100 - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0');
  };
  return `#${part(0)}${part(8)}${part(4)}`;
}

/** The same colour, made lighter or darker until it reads well on `on`. */
export function readableOn(color, on, wanted = 4.5) {
  if (contrastRatio(color, on) >= wanted) return color;
  const [h, s, l] = hexToHsl(color);
  let best = color;
  for (let step = 1; step <= 100; step += 1) {
    for (const next of [l + step, l - step]) {
      if (next < 0 || next > 100) continue;
      const candidate = hslToHex(h, s, next);
      if (contrastRatio(candidate, on) >= wanted) return candidate;
      if (contrastRatio(candidate, on) > contrastRatio(best, on)) best = candidate;
    }
  }
  return best;
}

/** A full set of matching colours grown from one. */
export function paletteFrom(color, dark) {
  const [h, s] = hexToHsl(color);
  const tint = Math.min(s, 30);
  const shade = (saturation, light) => hslToHex(h, saturation, light);
  const c = dark
    ? { bg: shade(tint, 9), bg2: shade(tint, 6), surface: shade(tint, 13), surface2: shade(tint, 17), surface3: shade(tint, 22), border: shade(tint, 25), borderStrong: shade(tint, 36), text: shade(tint / 2, 93), text2: shade(tint / 2, 72), text3: shade(tint / 3, 54) }
    : { bg: shade(tint, 95), bg2: shade(tint, 91), surface: shade(tint, 98), surface2: shade(tint, 93), surface3: shade(tint, 88), border: shade(tint, 83), borderStrong: shade(tint, 72), text: shade(tint, 14), text2: shade(tint / 2, 35), text3: shade(tint / 3, 48) };
  c.accent = readableOn(fullHex(color), c.bg);
  const [ah, as, al] = hexToHsl(c.accent);
  c.accentHover = hslToHex(ah, as, Math.max(0, Math.min(100, al + (dark ? 10 : -10))));
  c.onAccent = contrastRatio('#ffffff', c.accent) >= contrastRatio(shade(tint, 8), c.accent) ? '#ffffff' : shade(tint, 8);
  return c;
}

const PAIRS = [
  ['text', 'bg', 'Text on the page'], ['text', 'surface', 'Text on cards'],
  ['text2', 'bg', 'Secondary text on the page'], ['text2', 'surface', 'Secondary text on cards'],
  ['accent', 'bg', 'Links on the page'], ['onAccent', 'accent', 'Text on buttons'],
];

/** Text that is hard to read in this set of colours. */
export const readingProblems = (colors) => PAIRS
  .map(([key, on, label]) => ({ key, on, label, ratio: contrastRatio(colors[key], colors[on]) }))
  .filter(({ ratio }) => ratio !== null && ratio < 4.5);

/** The colour changes that make every pair readable. */
export function fixReading(colors) {
  const fixed = {};
  // Twice: moving the accent for its links changes what the button text needs.
  for (let round = 0; round < 2; round += 1) {
    for (const { key, on } of readingProblems({ ...colors, ...fixed })) {
      fixed[key] = readableOn(fixed[key] ?? colors[key], fixed[on] ?? colors[on]);
    }
  }
  return fixed;
}

// ---------- share codes ----------

const PREFIX = 'TM1-';

export function themeToCode(theme) {
  const settings = Object.fromEntries(Object.entries(theme.settings).filter(([, group]) => Object.keys(group ?? {}).length));
  const bytes = new TextEncoder().encode(JSON.stringify([theme.name, theme.baseTheme, settings, theme.description || '']));
  return PREFIX + btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** Reads a share code or the text of a theme file; the file rules check both. */
export function readTheme(input) {
  const text = input.trim();
  if (!text.startsWith(PREFIX)) {
    return text.startsWith('{') ? parseThemeFile(text) : { ok: false, error: 'That is not a theme. A code starts with TM1-.' };
  }
  try {
    const raw = atob(text.slice(PREFIX.length).replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/'));
    const [name, baseTheme, settings, description] = JSON.parse(new TextDecoder().decode(Uint8Array.from(raw, (c) => c.charCodeAt(0))));
    return parseThemeFile(JSON.stringify({ format: THEME_FORMAT, schemaVersion: SCHEMA_VERSION, name, baseTheme, settings, description }));
  } catch {
    return { ok: false, error: 'That code is not complete. Copy all of it and try again.' };
  }
}
