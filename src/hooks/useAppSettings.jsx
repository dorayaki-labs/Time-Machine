import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useState } from 'react';
import {
  APP_SETTINGS_KEY, loadAppSettings, saveAppSettings, defaultAppSettings, applyAppSettings,
} from '@/lib/appSettings.js';

/**
 * App settings context: loads once from localStorage, keeps every consumer
 * in sync (change the top bar order in Settings and the header re-renders
 * immediately) and persists on every change. A corrupted store silently
 * falls back to the defaults (loadAppSettings validates).
 */
const AppSettingsContext = createContext(null);

export function AppSettingsProvider({ children }) {
  const [settings, setSettings] = useState(() => loadAppSettings());

  useEffect(() => { saveAppSettings(settings); }, [settings]);
  // Before paint, so an effect that is switched off never flashes first.
  useLayoutEffect(() => { applyAppSettings(settings); }, [settings]);

  // Another tab changed the settings: follow along.
  useEffect(() => {
    const onStorage = (e) => {
      if (e.key === APP_SETTINGS_KEY) setSettings(loadAppSettings());
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const update = useCallback((key, value) => {
    setSettings((current) => ({ ...current, [key]: value }));
  }, []);

  // Having read the guidelines is not a preference, so a reset keeps it.
  const resetAll = useCallback(() => setSettings(({ guidelinesSeen }) => ({ ...defaultAppSettings(), guidelinesSeen })), []);

  const replace = useCallback((next) => setSettings(next), []);

  const value = useMemo(
    () => ({ settings, update, resetAll, replace }),
    [settings, update, resetAll, replace],
  );

  return <AppSettingsContext.Provider value={value}>{children}</AppSettingsContext.Provider>;
}

export function useAppSettings() {
  const ctx = useContext(AppSettingsContext);
  if (!ctx) {
    // Used outside the provider (should not happen): fall back to defaults
    // rather than crash the header.
    return { settings: defaultAppSettings(), update: () => {}, resetAll: () => {}, replace: () => {} };
  }
  return ctx;
}
