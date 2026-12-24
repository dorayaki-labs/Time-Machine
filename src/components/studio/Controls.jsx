// The controls of the theme studio. ToggleControl is shared with the settings.
import { useEffect, useState } from 'react';
import { fullHex } from '@/lib/themeTools.js';
import { isValidColor } from '@/lib/themeSchema.js';

const isSet = (value) => value !== undefined && value !== null;

function ResetButton({ label, onReset }) {
  return <button type="button" className="studio-reset" onClick={onReset} aria-label={`Reset ${label}`}>Reset</button>;
}

function ControlRow({ label, help, action, inline = false, children }) {
  return (
    <div className={`studio-control${inline ? ' studio-control--inline' : ''}`}>
      <div className="studio-control__head"><span className="studio-control__label">{label}</span>{action}</div>
      {children}
      {help ? <p className="studio-control__help">{help}</p> : null}
    </div>
  );
}

/** `value` is what the theme changed, `fallback` what it has otherwise. */
export function ColorControl({ label, value, fallback = '#000000', onChange, onReset }) {
  const shown = isValidColor(value) ? fullHex(value) : fallback;
  const [typed, setTyped] = useState(shown);
  useEffect(() => setTyped(shown), [shown]);
  return (
    <div className="studio-color">
      <label className="studio-color__swatch" style={{ background: shown }}>
        <input type="color" value={shown} onChange={(e) => onChange(e.target.value)} aria-label={label} />
      </label>
      <span className="studio-color__label">{label}</span>
      {isSet(value) ? <ResetButton label={label} onReset={onReset} /> : null}
      <input
        type="text" className={`studio-color__hex mono${isValidColor(typed) ? '' : ' has-error'}`} value={typed} maxLength={7} spellCheck={false}
        aria-label={`${label} as a code`}
        onChange={(e) => { const next = e.target.value.trim(); setTyped(next); if (isValidColor(next)) onChange(fullHex(next)); }}
        onBlur={() => setTyped(shown)}
      />
    </div>
  );
}

export function RangeControl({ label, value, fallback, min, max, step, unit = '', help, onChange, onReset }) {
  const shown = isSet(value) ? value : fallback;
  return (
    <ControlRow label={label} help={help} action={(
      <span className="studio-control__value">
        {isSet(value) ? <ResetButton label={label} onReset={onReset} /> : null}
        <span className="mono">{shown}{unit}</span>
      </span>
    )}>
      <input type="range" min={min} max={max} step={step} value={shown} aria-label={label} onChange={(e) => onChange(Number(e.target.value))} />
    </ControlRow>
  );
}

export function ChoiceControl({ label, options, value, fallback, help, onChange }) {
  const current = value ?? fallback;
  return (
    <ControlRow label={label} help={help}>
      <div className="studio-choice" role="group" aria-label={label}>
        {options.map((o) => (
          <button key={o.value} type="button" aria-pressed={o.value === current} className={o.value === current ? 'is-active' : ''}
            style={o.stack ? { fontFamily: o.stack } : undefined} onClick={() => onChange(o.value)}>
            {o.label.replace(' (default)', '')}
          </button>
        ))}
      </div>
    </ControlRow>
  );
}

export function ToggleControl({ label, value, fallback = true, help, onChange }) {
  const on = isSet(value) ? Boolean(value) : fallback;
  return (
    <ControlRow label={label} help={help}>
      <button type="button" role="switch" aria-checked={on} aria-label={label} className={`studio-switch${on ? ' is-on' : ''}`} onClick={() => onChange(!on)}>
        <span className="studio-switch__knob" />
      </button>
    </ControlRow>
  );
}

/** Pictures the site has no icon for. */
export function UndoIcon({ flipped = false }) {
  return (
    <svg className="icon" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={flipped ? { transform: 'scaleX(-1)' } : undefined}>
      <path d="M8 5 4 9l4 4M4 9h10a6 6 0 0 1 0 12h-3" />
    </svg>
  );
}

