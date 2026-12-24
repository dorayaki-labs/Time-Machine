// The theme studio. Pick a theme, or open one and change anything about it.
// Everything is applied to the real site while you edit; only Save keeps it.
// Themes live in this browser and never touch the archive or an account.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import Icon from '@/components/Icon.jsx';
import PageContainer from '@/components/PageContainer.jsx';
import Popup from '@/components/Popup.jsx';
import { ChoiceControl, ColorControl, RangeControl, ToggleControl, UndoIcon } from '@/components/studio/Controls.jsx';
import StudioPreview from '@/components/studio/Preview.jsx';
import ThemeCard from '@/components/studio/ThemeCard.jsx';
import useDocumentTitle from '@/hooks/useDocumentTitle.js';
import useTheme from '@/hooks/useTheme.jsx';
import { BASE_THEMES, COLOR_GROUPS, EMPTY_SETTINGS, SETTINGS_SCHEMA, glassIsOn, serializeTheme, themeFileName, validateSettings } from '@/lib/themeSchema.js';
import { basePalette, fixReading, hslToHex, paletteFrom, readTheme, readingProblems, themeToCode } from '@/lib/themeTools.js';

const TABS = [
  { id: 'colors', label: 'Colours' },
  { id: 'glass', label: 'Glass' },
  { id: 'background', label: 'Background' },
  { id: 'typography', label: 'Text' },
  { id: 'surfaces', label: 'Shape', groups: ['surfaces', 'layout'] },
  { id: 'catalogue', label: 'Cards' },
  { id: 'motion', label: 'Motion', groups: ['motion', 'accessibility'] },
];

const GLASS_LOOKS = [
  { label: 'Frosted', values: { opacity: 62, blur: 14, saturation: 120, edge: 22, shine: 0 } },
  { label: 'Clear', values: { opacity: 30, blur: 5, saturation: 150, edge: 45, shine: 8 } },
  { label: 'Thick', values: { opacity: 48, blur: 32, saturation: 180, edge: 30, shine: 14 } },
  { label: 'Milky', values: { opacity: 82, blur: 24, saturation: 100, edge: 12, shine: 4 } },
];

const DRAFT_KEY = 'tm-theme-draft';
const newId = () => `custom:${crypto.randomUUID?.() ?? `f${Date.now()}${Math.random().toString(36).slice(2, 8)}`}`;
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/** Settings with every group present; the old grain switch becomes a pattern. */
function openSettings(settings) {
  const next = { ...EMPTY_SETTINGS(), ...validateSettings(settings) };
  if (next.surfaces.grain === false) next.background.pattern ??= 'none';
  delete next.surfaces.grain;
  return next;
}

/** The theme being edited, with undo. Dragging a slider counts as one step. */
function useDraft() {
  const [state, setState] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(DRAFT_KEY));
      if (saved?.now?.settings && BASE_THEMES.some((t) => t.id === saved.now.baseTheme)) {
        return { now: { ...saved.now, settings: openSettings(saved.now.settings) }, start: saved.start, past: [], future: [] };
      }
    } catch { /* nothing usable was kept */ }
    return null;
  });
  const last = useRef({ tag: null, at: 0 });

  useEffect(() => {
    try {
      if (state) localStorage.setItem(DRAFT_KEY, JSON.stringify({ now: state.now, start: state.start }));
      else localStorage.removeItem(DRAFT_KEY);
    } catch { /* private mode: the draft just does not survive leaving */ }
  }, [state]);

  const open = useCallback((draft, { saved = true } = {}) => {
    last.current = { tag: null, at: 0 };
    setState({ now: draft, start: saved ? draft : null, past: [], future: [] });
  }, []);
  const change = useCallback((tag, update) => {
    const at = Date.now();
    const joined = tag === last.current.tag && at - last.current.at < 700;
    last.current = { tag, at };
    setState((s) => (s ? { ...s, now: update(s.now), past: joined && s.past.length ? s.past : [...s.past.slice(-60), s.now], future: [] } : s));
  }, []);
  const undo = useCallback(() => { last.current.tag = null; setState((s) => (s?.past.length ? { ...s, now: s.past.at(-1), past: s.past.slice(0, -1), future: [s.now, ...s.future] } : s)); }, []);
  const redo = useCallback(() => { last.current.tag = null; setState((s) => (s?.future.length ? { ...s, now: s.future[0], past: [...s.past, s.now], future: s.future.slice(1) } : s)); }, []);
  const close = useCallback(() => setState(null), []);
  return { draft: state?.now ?? null, dirty: Boolean(state) && !same(state.now, state.start), canUndo: Boolean(state?.past.length), canRedo: Boolean(state?.future.length), open, change, undo, redo, close };
}

function ShareDialog({ theme, onClose }) {
  const code = useMemo(() => themeToCode(theme), [theme]);
  const [copied, setCopied] = useState(false);
  const field = useRef(null);
  const copy = async () => {
    try { await navigator.clipboard.writeText(code); } catch { field.current?.select(); document.execCommand?.('copy'); }
    setCopied(true);
  };
  const download = () => {
    const url = URL.createObjectURL(new Blob([serializeTheme(theme)], { type: 'application/json' }));
    Object.assign(document.createElement('a'), { href: url, download: themeFileName(theme) }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return (
    <Popup title={<>Share {theme.name}</>} icon="palette" onClose={onClose}>
      <p>Send this code to a friend. They paste it under “Add a theme”.</p>
      <div className="field"><textarea ref={field} rows={5} className="mono" readOnly value={code} aria-label="Theme code" onFocus={(e) => e.target.select()} /></div>
      <div className="btn-row">
        <button type="button" className="btn btn--primary" onClick={copy}><Icon name={copied ? 'check' : 'copy'} size={16} /> {copied ? 'Copied' : 'Copy code'}</button>
        <button type="button" className="btn btn--ghost" onClick={download}><Icon name="download" size={16} /> Save as a file</button>
      </div>
    </Popup>
  );
}

function AddDialog({ onAdd, onClose }) {
  const [text, setText] = useState('');
  const [error, setError] = useState(null);
  const add = (input, close) => {
    const result = readTheme(input);
    if (!result.ok) { setError(result.error); return; }
    onAdd(result.theme);
    close();
  };
  return (
    <Popup title="Add a theme" icon="palette" onClose={onClose}>
      {(close) => (
        <form onSubmit={(e) => { e.preventDefault(); add(text, close); }}>
          <div className="field">
            <label htmlFor="theme-code">Theme code</label>
            <textarea id="theme-code" rows={5} className="mono" value={text} placeholder="TM1-..." spellCheck={false} onChange={(e) => { setText(e.target.value); setError(null); }} />
          </div>
          {error ? <p className="notice notice--error" role="alert">{error}</p> : null}
          <div className="btn-row">
            <button type="submit" className="btn btn--primary" disabled={!text.trim()}>Add theme</button>
            <label className="btn btn--ghost studio-file">
              Open a file
              <input type="file" accept="application/json,.json" onChange={async (e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (!file) return;
                if (file.size > 64 * 1024) { setError('That file is too large to be a theme.'); return; }
                add(await file.text(), close);
              }} />
            </label>
          </div>
        </form>
      )}
    </Popup>
  );
}

function ColorsTab({ draft, colors, change, setColor }) {
  const dark = BASE_THEMES.find((t) => t.id === draft.baseTheme)?.dark ?? false;
  // Only about your own changes; the built-in themes are not up for debate.
  const problems = Object.keys(draft.settings.colors).length ? readingProblems(colors) : [];
  const grow = (tag, color, wantDark) => change(tag, (d) => ({
    ...d,
    // Status colours come from the base, so it has to match light or dark.
    baseTheme: wantDark === dark ? d.baseTheme : wantDark ? 'dark' : 'light',
    settings: { ...d.settings, colors: paletteFrom(color, wantDark), glass: { ...d.settings.glass, on: glassIsOn(d) } },
  }));
  return (
    <>
      <div className="studio-group studio-quick">
        <h3>Start from one colour</h3>
        <p className="studio-control__help">Pick your favourite and the rest is matched to it.</p>
        <div className="studio-quick__row">
          <label className="studio-color__swatch studio-color__swatch--big" style={{ background: colors.accent }}>
            <input type="color" value={colors.accent ?? '#8fb8e3'} aria-label="Colour to build the theme from" onChange={(e) => grow('grow', e.target.value, dark)} />
          </label>
          <div className="studio-choice" role="group" aria-label="Light or dark">
            <button type="button" aria-pressed={!dark} className={dark ? '' : 'is-active'} onClick={() => grow('mode', colors.accent, false)}>Light</button>
            <button type="button" aria-pressed={dark} className={dark ? 'is-active' : ''} onClick={() => grow('mode', colors.accent, true)}>Dark</button>
          </div>
          <button type="button" className="btn btn--ghost btn--sm" onClick={() => grow(null, hslToHex(Math.random() * 360, 45 + Math.random() * 45, dark ? 68 : 42), dark)}>Surprise me</button>
        </div>
      </div>

      {problems.length ? (
        <div className="notice notice--warn studio-reading">
          <span><strong>Hard to read:</strong> {problems.map((p) => p.label.toLowerCase()).join(', ')}.</span>
          <button type="button" className="btn btn--ghost btn--sm" onClick={() => change(null, (d) => ({ ...d, settings: { ...d.settings, colors: { ...d.settings.colors, ...fixReading(colors) } } }))}>Fix it</button>
        </div>
      ) : null}

      {COLOR_GROUPS.map((group) => (
        <div key={group.id} className="studio-group">
          <h3>{group.label}</h3>
          {group.colors.map((c) => (
            <ColorControl key={c.key} label={c.label} value={draft.settings.colors[c.key]} fallback={basePalette(draft.baseTheme)[c.key]} onChange={(v) => setColor(c.key, v)} onReset={() => setColor(c.key, undefined)} />
          ))}
        </div>
      ))}
    </>
  );
}

function Fields({ group, draft, colors, setField }) {
  return Object.entries(SETTINGS_SCHEMA[group].fields).filter(([, f]) => !f.hidden).map(([key, field]) => {
    const props = {
      label: field.label, help: field.help, value: draft.settings[group][key], fallback: field.default,
      onChange: (v) => setField(group, key, v), onReset: () => setField(group, key, undefined),
    };
    if (field.type === 'enum') return <ChoiceControl key={key} {...props} options={field.options} />;
    if (field.type === 'color') return <ColorControl key={key} {...props} fallback={colors[field.fallback]} />;
    if (field.type === 'range') return <RangeControl key={key} {...props} min={field.min} max={field.max} step={field.step} unit={field.unit} />;
    return <ToggleControl key={key} {...props} />;
  });
}

function GlassTab({ draft, colors, change, setField }) {
  const on = glassIsOn(draft);
  const glass = draft.settings.glass;
  const plain = (draft.settings.background.style ?? 'plain') === 'plain';
  const matches = (look) => Object.entries(look.values).every(([key, value]) => (glass[key] ?? SETTINGS_SCHEMA.glass.fields[key].default) === value);
  return (
    <>
      <div className="studio-group">
        <ToggleControl label="Glass" help="Turns panels into frosted glass, on any theme." value={on} onChange={(v) => setField('glass', 'on', v)} />
        {on && plain ? (
          <div className="studio-tip">
            <span>Glass shows best with some colour behind it.</span>
            <button type="button" className="btn btn--ghost btn--sm" onClick={() => setField('background', 'style', 'glow')}>Add a glow</button>
          </div>
        ) : null}
      </div>
      <div className="studio-group" inert={!on}>
        <div className="studio-control">
          <span className="studio-control__label">Quick looks</span>
          <div className="studio-choice" role="group" aria-label="Quick looks">
            {GLASS_LOOKS.map((look) => (
              <button key={look.label} type="button" aria-pressed={matches(look)} className={matches(look) ? 'is-active' : ''} onClick={() => change(null, (d) => ({ ...d, settings: { ...d.settings, glass: { ...d.settings.glass, on: true, ...look.values } } }))}>{look.label}</button>
            ))}
          </div>
        </div>
        <Fields group="glass" draft={draft} colors={colors} setField={setField} />
      </div>
    </>
  );
}

function Editor({ studio, onSave, onShare, onClose, customThemes }) {
  const { draft, dirty, canUndo, canRedo, change, undo, redo } = studio;
  const { preview } = useTheme();
  const [tab, setTab] = useState('colors');
  const [comparing, setComparing] = useState(false);
  const [asking, setAsking] = useState(false);
  const saved = customThemes.find((t) => t.id === draft.id);

  // The whole site wears the draft. Comparing shows it without the changes.
  useEffect(() => {
    preview(comparing ? { baseTheme: saved?.baseTheme ?? draft.baseTheme, settings: saved?.settings ?? {} } : draft);
  }, [draft, comparing]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const onKey = (e) => {
      if (!(e.ctrlKey || e.metaKey) || /^(textarea|text)$/.test(e.target.type ?? '')) return;
      const key = e.key.toLowerCase();
      if (key === 'z') { e.preventDefault(); (e.shiftKey ? redo : undo)(); }
      if (key === 'y') { e.preventDefault(); redo(); }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [undo, redo]);

  const colors = { ...basePalette(draft.baseTheme), ...draft.settings.colors };
  const setField = (group, key, value) => change(`${group}.${key}`, (d) => {
    const next = { ...d.settings[group], [key]: value };
    if (value === undefined) delete next[key];
    return { ...d, settings: { ...d.settings, [group]: next } };
  });
  const setColor = (key, value) => setField('colors', key, value);
  const current = TABS.find((t) => t.id === tab);
  const groups = current.groups ?? [tab];
  const changed = groups.some((g) => Object.keys(draft.settings[g]).length);

  return (
    <>
      <div className="studio-bar">
        <button type="button" className="icon-btn" aria-label="Back to all themes" onClick={() => (dirty ? setAsking(true) : onClose())}><Icon name="arrowLeft" size={18} /></button>
        <input type="text" className="studio-bar__name" value={draft.name} maxLength={60} aria-label="Theme name" onChange={(e) => change('name', (d) => ({ ...d, name: e.target.value }))} />
        <div className="studio-bar__tools">
          <button type="button" className="icon-btn" aria-label="Undo" title="Undo" disabled={!canUndo} onClick={undo}><UndoIcon /></button>
          <button type="button" className="icon-btn" aria-label="Redo" title="Redo" disabled={!canRedo} onClick={redo}><UndoIcon flipped /></button>
          <button type="button" className="icon-btn" aria-label="Show without your changes" title="Show without your changes" aria-pressed={comparing} onClick={() => setComparing((v) => !v)}><Icon name={comparing ? 'eyeOff' : 'eye'} size={17} /></button>
        </div>
        <button type="button" className="btn btn--ghost btn--sm" onClick={onShare}>Share</button>
        <button type="button" className="btn btn--primary btn--sm" disabled={!dirty} onClick={onSave}>{dirty ? 'Save' : 'Saved'}</button>
      </div>
      {asking ? (
        <div className="studio-ask" role="alert">
          <span>Leave without saving {draft.name || 'this theme'}?</span>
          <button type="button" className="btn btn--ghost btn--sm" onClick={() => setAsking(false)}>Keep editing</button>
          <button type="button" className="btn btn--ghost btn--danger btn--sm" onClick={onClose}>Discard</button>
        </div>
      ) : null}

      <div className="studio">
        <section className="studio-panel" aria-label="Theme settings">
          <div className="studio-tabs" role="tablist">
            {TABS.map((t) => <button key={t.id} type="button" role="tab" aria-selected={t.id === tab} className={t.id === tab ? 'is-active' : ''} onClick={() => setTab(t.id)}>{t.label}</button>)}
          </div>
          <div className="studio-panel__body" role="tabpanel" key={tab}>
            {tab === 'colors' ? <ColorsTab draft={draft} colors={colors} change={change} setColor={setColor} /> : null}
            {tab === 'glass' ? <GlassTab draft={draft} colors={colors} change={change} setField={setField} /> : null}
            {tab !== 'colors' && tab !== 'glass' ? groups.map((g) => (
              <div key={g} className="studio-group">
                {groups.length > 1 ? <h3>{SETTINGS_SCHEMA[g].label}</h3> : null}
                <Fields group={g} draft={draft} colors={colors} setField={setField} />
              </div>
            )) : null}
            {changed ? (
              <button type="button" className="btn btn--ghost btn--sm" onClick={() => change(null, (d) => ({ ...d, settings: { ...d.settings, ...Object.fromEntries(groups.map((g) => [g, {}])) } }))}>Reset {current.label.toLowerCase()}</button>
            ) : null}
          </div>
        </section>
        <aside className="studio-side" aria-label="Preview"><StudioPreview /></aside>
      </div>
    </>
  );
}

export default function Customize() {
  useDocumentTitle('Customize');
  const { activeId, customThemes, applyBuiltin, applyCustom, clearPreview, saveTheme, deleteTheme, duplicateTheme, storageWarning } = useTheme();
  const studio = useDraft();
  const { draft, open, close } = studio;
  const [sharing, setSharing] = useState(null);
  const [adding, setAdding] = useState(false);
  const [deleting, setDeleting] = useState(null);
  const fromSettings = useLocation().state?.from === 'settings';

  // Leaving puts the saved theme back. The draft itself waits for your return.
  useEffect(() => () => clearPreview(), []); // eslint-disable-line react-hooks/exhaustive-deps

  const edit = (theme) => open({ id: theme.id, name: theme.name, description: theme.description ?? '', baseTheme: theme.baseTheme, settings: openSettings(theme.settings) });
  const copyOf = (base) => open({ id: newId(), name: `My ${base.label}`, description: '', baseTheme: base.id, settings: EMPTY_SETTINGS() }, { saved: false });
  const leave = () => { close(); clearPreview(); };
  const save = () => {
    const existing = customThemes.find((t) => t.id === draft.id);
    edit(saveTheme({ ...draft, name: draft.name.trim() || 'My theme', createdAt: existing?.createdAt ?? new Date().toISOString() }));
  };

  return (
    <PageContainer className="customize">
      {fromSettings ? <Link to="/settings" className="btn btn--ghost btn--sm customize__back"><Icon name="arrowLeft" size={16} /> Settings</Link> : null}
      {storageWarning ? <p className="notice notice--warn" role="alert">{storageWarning}</p> : null}

      {draft ? (
        <>
          <h1 className="sr-only">Theme editor</h1>
          <Editor studio={studio} customThemes={customThemes} onSave={save} onClose={leave} onShare={() => setSharing(draft)} />
        </>
      ) : (
        <>
          <header className="page-opening">
            <h1>Make Time Machine yours.</h1>
            <p className="page-opening__lead">Click a theme to wear it, or edit one to change anything you like.</p>
          </header>

          <section className="studio-shelf">
            <header className="section-head studio-shelf__head">
              <h2>Your themes</h2>
              <button type="button" className="btn btn--ghost btn--sm" onClick={() => setAdding(true)}>Add a theme</button>
              <button type="button" className="btn btn--primary btn--sm" onClick={() => copyOf(BASE_THEMES.find((t) => t.id === (activeId === 'light' ? 'light' : 'dark')))}><Icon name="plus" size={15} /> New theme</button>
            </header>
            {customThemes.length ? (
              <ul className="theme-grid">
                {customThemes.map((t) => (
                  <ThemeCard key={t.id} name={t.name} baseTheme={t.baseTheme} settings={t.settings} active={activeId === t.id} onUse={() => applyCustom(t.id)}>
                    {deleting === t.id ? (
                      <>
                        <button type="button" className="btn btn--ghost btn--danger btn--sm" onClick={() => { deleteTheme(t.id); setDeleting(null); }}>Delete</button>
                        <button type="button" className="btn btn--ghost btn--sm" onClick={() => setDeleting(null)}>Keep</button>
                      </>
                    ) : (
                      <>
                        <button type="button" className="btn btn--ghost btn--sm" onClick={() => edit(t)}>Edit</button>
                        <button type="button" className="icon-btn" aria-label={`Share ${t.name}`} title="Share" onClick={() => setSharing(t)}><Icon name="copyLink" size={15} /></button>
                        <button type="button" className="icon-btn" aria-label={`Duplicate ${t.name}`} title="Duplicate" onClick={() => duplicateTheme(t.id)}><Icon name="copy" size={15} /></button>
                        <button type="button" className="icon-btn" aria-label={`Delete ${t.name}`} title="Delete" onClick={() => setDeleting(t.id)}><Icon name="trash" size={15} /></button>
                      </>
                    )}
                  </ThemeCard>
                ))}
              </ul>
            ) : <p className="muted">Nothing here yet. Edit one of the themes below and it lands here.</p>}
          </section>

          <section className="studio-shelf">
            <h2>Built in</h2>
            <ul className="theme-grid">
              {BASE_THEMES.map((t) => (
                <ThemeCard key={t.id} name={t.label} baseTheme={t.id} active={activeId === t.id} onUse={() => applyBuiltin(t.id)}>
                  <button type="button" className="btn btn--ghost btn--sm" aria-label={`Edit a copy of ${t.label}`} onClick={() => copyOf(t)}>Edit a copy</button>
                </ThemeCard>
              ))}
            </ul>
          </section>
        </>
      )}

      {sharing ? <ShareDialog theme={sharing} onClose={() => setSharing(null)} /> : null}
      {adding ? <AddDialog onAdd={(theme) => saveTheme(theme)} onClose={() => setAdding(false)} /> : null}
    </PageContainer>
  );
}
