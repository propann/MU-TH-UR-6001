// V19 — préférences d'affichage persistées localement (localStorage uniquement,
// jamais côté serveur ni dans le coffre) + état global de concentration.
export interface UiPrefs {
  sideCollapsed: boolean;
  explorerOpen: boolean;
  explorerW: number;
  tocOpen: boolean;
  propsOpen: boolean;
  mode: 'lecture' | 'edition' | 'concentration';
  prevMode: 'lecture' | 'edition';
  readWidth: number | 'full'; // 720 / 960 / 1200 / 'full'
  fontSize: number;            // px
  preview: boolean;            // aperçu visible en mode édition
  split: number;               // % de l'éditeur quand l'aperçu est visible
}

const KEY = 'mother-ui-v19';

export const DEFAULT_PREFS: UiPrefs = {
  sideCollapsed: false,
  explorerOpen: true,
  explorerW: 260,
  tocOpen: true,
  propsOpen: false,
  mode: 'lecture',
  prevMode: 'lecture',
  readWidth: 960,
  fontSize: 15,
  preview: false,
  split: 50,
};

export function loadPrefs(): UiPrefs {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...DEFAULT_PREFS };
    return { ...DEFAULT_PREFS, ...(JSON.parse(raw) as Partial<UiPrefs>) };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

export function savePrefs(p: UiPrefs): void {
  try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* stockage indisponible : on ignore */ }
}

// Mode concentration global : classe posée sur <body>, écoutée par App (sidebar)
// et Memory (panneaux). Hotkey géré dans Memory.
export function setConcentration(on: boolean): void {
  document.body.classList.toggle('concentration', on);
  window.dispatchEvent(new CustomEvent('mother:concentration', { detail: on }));
}
