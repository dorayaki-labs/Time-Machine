import { createContext, useContext, useEffect, useState } from 'react';
import { catalogStatus, reloadCatalog, startCatalog, watchCatalog } from '@/lib/catalog.js';

const CatalogContext = createContext({ ready: false, full: false, settled: false, error: null, version: 0 });

/**
 * Loads the archive once at the root of the app, the visible part first (see
 * lib/catalog.js). Pages read the catalogue through the synchronous getters there
 * and show again whenever `version` moves on.
 *
 * Because archive JSON commits do not redeploy the site, the browser also looks
 * for newer data when someone comes back to the tab, at most once a minute.
 */
export function CatalogProvider({ children }) {
  const [status, setStatus] = useState(() => { startCatalog(); return catalogStatus(); });

  useEffect(() => {
    const update = () => setStatus(catalogStatus());
    update();
    return watchCatalog(update);
  }, []);

  useEffect(() => {
    if (import.meta.env.DEV) return undefined;
    let lastCheck = Date.now();
    const check = () => {
      if (document.visibilityState !== 'visible' || !catalogStatus().settled || Date.now() - lastCheck < 60_000) return;
      lastCheck = Date.now();
      reloadCatalog().catch(() => { /* stay on the data we already have */ });
    };
    window.addEventListener('focus', check);
    document.addEventListener('visibilitychange', check);
    return () => {
      window.removeEventListener('focus', check);
      document.removeEventListener('visibilitychange', check);
    };
  }, []);

  return <CatalogContext.Provider value={status}>{children}</CatalogContext.Provider>;
}

export const useCatalog = () => useContext(CatalogContext);
