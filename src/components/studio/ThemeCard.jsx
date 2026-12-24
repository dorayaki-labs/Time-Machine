// A theme as a tiny drawing of the site in its own colours.
import { basePalette } from '@/lib/themeTools.js';
import { glassIsOn } from '@/lib/themeSchema.js';

export default function ThemeCard({ name, baseTheme, settings = {}, active, onUse, children }) {
  const c = { ...basePalette(baseTheme), ...settings.colors };
  const radius = Math.round((settings.surfaces?.radius ?? 12) / 2);
  const backdrop = settings.background?.style;
  const [one, two] = [settings.background?.color1 ?? c.accent, settings.background?.color2 ?? c.review];
  const glass = glassIsOn({ baseTheme, settings });
  const panel = { background: glass ? `color-mix(in srgb, ${c.surface} 60%, transparent)` : c.surface, borderColor: c.border };
  return (
    <li className={`theme-card${active ? ' is-active' : ''}`}>
      <button type="button" className="theme-card__use" aria-pressed={active} onClick={onUse}>
        <span className="theme-card__art" aria-hidden="true" style={{ background: c.bg }}>
          {backdrop && backdrop !== 'plain' ? <span className="theme-card__backdrop" style={{ background: `linear-gradient(150deg, ${one}, ${two})`, opacity: (settings.background.strength ?? 35) / 100 }} /> : null}
          <span className="theme-card__bar" style={panel}><i style={{ background: c.accent }} /><i style={{ background: c.text3 }} /><i style={{ background: c.text3 }} /></span>
          <span className="theme-card__title" style={{ background: c.text }} />
          <span className="theme-card__row">
            {[c.accent, c.surface3, c.review].map((art, i) => (
              <span key={i} className="theme-card__mini" style={{ ...panel, borderRadius: radius }}>
                <i style={{ background: art }} /><b style={{ background: c.text2 }} />
              </span>
            ))}
          </span>
        </span>
        <span className="theme-card__name">{name}</span>
      </button>
      <span className="theme-card__actions">{children}</span>
    </li>
  );
}
