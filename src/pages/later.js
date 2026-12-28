// Parts most visits never open. They stay out of the first download and are
// fetched quietly once the site is on screen, so opening one is still instant.
import { lazy } from 'react';

const parts = [];
const later = (load) => { parts.push(load); return lazy(load); };

export const Staff = later(() => import('./Staff.jsx'));
export const OwnerPanel = later(() => import('./OwnerPanel.jsx'));
export const Customize = later(() => import('./Customize.jsx'));
export const Statistics = later(() => import('./Statistics.jsx'));
export const Contribute = later(() => import('./Contribute.jsx'));
export const AccountSettings = later(() => import('./AccountSettings.jsx'));
export const Privacy = later(() => import('./Privacy.jsx'));
export const EntryEditDialog = later(() => import('@/components/EntryEditDialog.jsx'));
export const ArchiveEditorDialog = later(() => import('@/components/ArchiveEditorDialog.jsx'));
export const AddEntryDialog = later(() => import('@/components/AddEntryDialog.jsx'));

/** One after another, when the browser has nothing better to do. */
export function fetchLater() {
  const idle = window.requestIdleCallback ?? ((run) => setTimeout(run, 300));
  const next = () => { const load = parts.shift(); if (load) idle(() => load().catch(() => {}).finally(next)); };
  if (!navigator.connection?.saveData) next();
}
