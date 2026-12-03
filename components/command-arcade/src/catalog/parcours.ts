// ARCADE-03 LOT 4 — Parcours progressifs (données seules, aucune nouvelle interface).
// Niveaux : débutant → technicien → administrateur → expert.
// Révision ciblée : sessions construites à partir des erreurs du joueur (CommandMastery).
import type { CommandCategory, CommandEntry, CommandMastery, DifficultyLevel } from '../engine/types';

export type ParcoursId = 'debutant' | 'technicien' | 'administrateur' | 'expert';

export interface Parcours {
  id: ParcoursId;
  label: string;
  description: string;
  /** Niveaux de difficulté inclus dans le parcours. */
  niveaux: DifficultyLevel[];
  /** Catégories couvertes (toutes si vide). */
  categories?: CommandCategory[];
}

export const PARCOURS: Parcours[] = [
  { id: 'debutant', label: 'Débutant', description: 'Fondamentaux : commandes de base, diagnostic simple (niveau 1).', niveaux: [1] },
  { id: 'technicien', label: 'Technicien', description: 'Intermédiaire : services, réseau, premiers diagnostics (niveaux 1-2).', niveaux: [1, 2] },
  { id: 'administrateur', label: 'Administrateur', description: 'Avancé : stockage, LVM, DNS/DHCP, AD, Cisco (niveaux 1-3, focus 2-3).', niveaux: [1, 2, 3] },
  { id: 'expert', label: 'Expert', description: 'Expert : VLAN, nftables, STP, GPO, labo sécurité (niveau 3).', niveaux: [3], categories: ['Réseau & Routage', 'Sécurité & Pare-feu', 'Cisco IOS (Switch)', 'Cisco IOS (Routeur)', 'Windows Server', 'Wireshark & Analyse'] },
];

export function filterParcours(p: Parcours, all: CommandEntry[]): CommandEntry[] {
  return all.filter((c) => p.niveaux.includes(c.difficulty) && (!p.categories || p.categories.length === 0 || p.categories.includes(c.category)));
}

/** Session de révision ciblée sur les erreurs du joueur (maîtrise persistée). */
export function revisionCiblee(mastery: Record<string, CommandMastery>, all: CommandEntry[], max = 10): CommandEntry[] {
  const enErreur = Object.values(mastery)
    .filter((m) => m.errors > m.successes)
    .sort((a, b) => b.errors - a.errors)
    .map((m) => m.commandId);
  const set = new Set(enErreur);
  return all.filter((c) => set.has(c.id)).slice(0, max);
}
