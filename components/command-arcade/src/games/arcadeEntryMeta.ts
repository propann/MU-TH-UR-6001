/**
 * @file arcadeEntryMeta.ts
 * @description Helpers partagés d'affichage des entrées (commandes + raccourcis)
 * entre l'arène de jeu et le panneau NEXT.
 */
import { ALL_SHORTCUTS } from '../catalog/index';
import type { CommandEntry, ShortcutSystem } from '../engine/types';
import { getCategoryTheme, getShortcutSystemTheme } from '../themes/systemThemes';

/** Systèmes de raccourcis présents dans le curriculum, dans leur ordre d'apparition. */
export const SHORTCUT_SYSTEMS: ShortcutSystem[] = Array.from(
  new Set(ALL_SHORTCUTS.map((s) => s.system))
);

export const SHORTCUT_SYSTEM_BY_ID = new Map(ALL_SHORTCUTS.map((s) => [s.id, s.system]));

/** Couleur d'une carte : celle du système pour un raccourci, du domaine pour une commande. */
export const entryThemeOf = (entry: CommandEntry) => {
  const sys = SHORTCUT_SYSTEM_BY_ID.get(entry.id);
  return sys ? getShortcutSystemTheme(sys) : getCategoryTheme(entry.category);
};

/** Étiquette d'une carte : « Raccourci · Windows 11 » ou le domaine de la commande. */
export const entryLabelOf = (entry: CommandEntry) => {
  const sys = SHORTCUT_SYSTEM_BY_ID.get(entry.id);
  return sys ? `Raccourci · ${sys}` : entry.category;
};
