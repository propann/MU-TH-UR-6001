// ARCADE-03 — Index central du catalogue : fusion de toutes les sources avec
// déduplication par identifiant (premier occurrence conservé, fiches originales
// préservées dans leurs fichiers). Source unique pour l'UI et les tests.
import { BUILTIN_TSSR_COMMANDS } from './tssrCurriculum';
import { EXTENDED_TSSR_AND_AI_COMMANDS } from './tssrExtendedCommands';
import { TSSR_PACK_COMMANDS } from './tssrPackCommands';
import { CISCO_SWITCH_COMMANDS } from './ciscoSwitchCommands';
import { ENRICHED_TSSR_COMMANDS } from './tssrEnriched';
import { SHORTCUTS_CURRICULUM, OMARCHY_CLI_COMMANDS } from './shortcutsCurriculum';
import type { CommandEntry, ShortcutEntry } from '../engine/types';

function dedupeById<T extends { id: string }>(list: T[]): T[] {
  const seen = new Set<string>();
  return list.filter((e) => (seen.has(e.id) ? false : (seen.add(e.id), true)));
}

export const ALL_COMMANDS: CommandEntry[] = dedupeById([
  ...BUILTIN_TSSR_COMMANDS,
  ...EXTENDED_TSSR_AND_AI_COMMANDS,
  ...TSSR_PACK_COMMANDS,
  ...CISCO_SWITCH_COMMANDS,
  ...ENRICHED_TSSR_COMMANDS,
  ...OMARCHY_CLI_COMMANDS,
]);

export const ALL_SHORTCUTS: ShortcutEntry[] = dedupeById([...SHORTCUTS_CURRICULUM]);
