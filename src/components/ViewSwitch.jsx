import Icon from './Icon.jsx';
import { useAppSettings } from '@/hooks/useAppSettings.jsx';

/** One or two cards per row. Phones only (mobile.css shows it): wider screens
 *  already fit as many cards as there is room for. One choice for every list. */
export default function ViewSwitch() {
  const { settings, update } = useAppSettings();
  const option = (two, icon, label) => (
    <button type="button" className={settings.twoCards === two ? 'is-active' : ''} aria-pressed={settings.twoCards === two}
      aria-label={label} title={label} onClick={() => update('twoCards', two)}>
      <Icon name={icon} size={18} />
    </button>
  );
  return (
    <div className="view-switch" role="group" aria-label="Cards per row">
      {option(false, 'viewOne', 'One card per row')}
      {option(true, 'viewTwo', 'Two cards per row')}
    </div>
  );
}
