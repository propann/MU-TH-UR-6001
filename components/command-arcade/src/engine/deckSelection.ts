import type {
  CommandCategory,
  CommandEntry,
  CommandMastery,
  DifficultyLevel,
} from '../engine/types';

/**
 * @file deckSelection.ts
 * @description Choix du deck partagé par l'Entraînement et l'Arcade :
 *  - sélection de plusieurs domaines à la fois (ensemble vide = tous) ;
 *  - parcours prêts à l'emploi alignés sur le programme de la formation TSSR ;
 *  - progression par niveaux : le niveau N+1 se débloque quand 70 % des cartes
 *    du niveau N sont maîtrisées (2 frappes parfaites).
 */

/** Ordre d'affichage des domaines, du plus utile en TSSR au bonus. */
export const CATEGORY_ORDER: CommandCategory[] = [
  // Réseau (modules 2 et 4)
  'Cisco IOS (Switch)',
  'Cisco IOS (Routeur)',
  'Réseau & Routage',
  'Wireshark & Analyse',
  // Windows (modules 6 à 9)
  'Windows & AD',
  'Windows Server',
  'PowerShell',
  'Support Poste Windows',
  // Linux (modules 3 et 5)
  'Linux Admin',
  'Scripts Bash',
  'Services & Conteneurs',
  // Exploitation et sécurité (modules 5, 10)
  'Virtualisation & Sauvegarde',
  'Supervision & Journaux',
  'Sécurité & Pare-feu',
  // Bonus
  'macOS CLI',
  'Omarchy & Hyprland',
  'IA & LLM CLI',
];

/** Familles de domaines pour regrouper l'UI (cases à cocher dépliables). */
export interface CategoryFamily {
  id: string;
  label: string;
  categories: CommandCategory[];
}

/** Regroupement des domaines en familles, aligné sur CATEGORY_ORDER et les parcours TSSR. */
export const CATEGORY_FAMILIES: CategoryFamily[] = [
  {
    id: 'reseau',
    label: 'Réseau',
    categories: ['Cisco IOS (Switch)', 'Cisco IOS (Routeur)', 'Réseau & Routage', 'Wireshark & Analyse'],
  },
  {
    id: 'windows',
    label: 'Windows',
    categories: ['Windows & AD', 'Windows Server', 'PowerShell', 'Support Poste Windows'],
  },
  {
    id: 'linux',
    label: 'Linux',
    categories: ['Linux Admin', 'Scripts Bash', 'Services & Conteneurs'],
  },
  {
    id: 'exploitation',
    label: 'Exploitation & Sécurité',
    categories: ['Virtualisation & Sauvegarde', 'Supervision & Journaux', 'Sécurité & Pare-feu'],
  },
  {
    id: 'bonus',
    label: 'Bonus',
    categories: ['macOS CLI', 'Omarchy & Hyprland', 'IA & LLM CLI'],
  },
];

export interface LearningPath {
  id: string;
  label: string;
  /** Explication affichée au survol : à quel moment de la formation ce parcours sert. */
  hint: string;
  categories: CommandCategory[];
}

/** Parcours guidés, dans l'ordre du programme de la formation. */
export const LEARNING_PATHS: LearningPath[] = [
  {
    id: 'reseau',
    label: 'Réseau & Cisco',
    hint: 'Modules 2 et 4 (Yann) : switchs et routeurs Cisco, adressage IP, VLAN, NAT, ACL, Wireshark',
    categories: ['Cisco IOS (Switch)', 'Cisco IOS (Routeur)', 'Réseau & Routage', 'Wireshark & Analyse'],
  },
  {
    id: 'linux',
    label: 'Linux',
    hint: 'Modules 3 et 5 (Frédérick) : serveur Linux, services, scripts Bash',
    categories: ['Linux Admin', 'Scripts Bash', 'Services & Conteneurs'],
  },
  {
    id: 'windows',
    label: 'Windows',
    hint: 'Modules 6 à 8 (Cyrill) : Windows Server, Active Directory, DNS, DHCP, GPO, PowerShell',
    categories: ['Windows & AD', 'Windows Server', 'PowerShell'],
  },
  {
    id: 'support',
    label: 'Support',
    hint: 'Modules 1 et 9 : support utilisateurs, poste Windows, consoles, assistance à distance',
    categories: ['Support Poste Windows', 'Windows & AD'],
  },
  {
    id: 'exploitation',
    label: 'Exploitation',
    hint: 'Modules 5 et 10 : virtualisation, sauvegarde et restauration, supervision, journaux',
    categories: ['Virtualisation & Sauvegarde', 'Supervision & Journaux'],
  },
  {
    id: 'securite',
    label: 'Sécurité',
    hint: 'Modules 4 et 10 : pare-feu, accès, durcissement',
    categories: ['Sécurité & Pare-feu'],
  },
  {
    id: 'tssr',
    label: 'Tout TSSR',
    hint: 'Tous les thèmes du programme, sans les bonus (macOS, Omarchy, IA)',
    categories: [
      'Cisco IOS (Switch)',
      'Cisco IOS (Routeur)',
      'Réseau & Routage',
      'Wireshark & Analyse',
      'Windows & AD',
      'Windows Server',
      'PowerShell',
      'Support Poste Windows',
      'Linux Admin',
      'Scripts Bash',
      'Services & Conteneurs',
      'Virtualisation & Sauvegarde',
      'Supervision & Journaux',
      'Sécurité & Pare-feu',
    ],
  },
  {
    id: 'bonus',
    label: 'Bonus',
    hint: 'Hors programme : macOS, Omarchy, IA en ligne de commande',
    categories: ['macOS CLI', 'Omarchy & Hyprland', 'IA & LLM CLI'],
  },
];

export const LEVEL_NAMES: Record<DifficultyLevel, string> = {
  1: 'Fondamentaux',
  2: 'Intermédiaire',
  3: 'Avancé',
};

/** Nombre de frappes parfaites pour qu'une carte compte comme maîtrisée. */
export const MASTERY_SUCCESSES = 2;
/** Part des cartes d'un niveau à maîtriser pour débloquer le suivant. */
export const UNLOCK_RATIO = 0.7;

/** Forme commune aux maîtrises de commandes et de raccourcis. */
type MasteryLike = Pick<CommandMastery, 'successes' | 'errors'>;

export function isMastered(m?: MasteryLike): boolean {
  return !!m && m.successes >= MASTERY_SUCCESSES;
}

/** Carte à revoir : jamais faite, déjà ratée, ou pas encore maîtrisée. */
export function needsReview(m?: MasteryLike): boolean {
  return !m || m.errors > 0 || m.successes < MASTERY_SUCCESSES;
}

/** Domaines présents dans les commandes, dans l'ordre de CATEGORY_ORDER. */
export function orderedCategories(commands: CommandEntry[]): CommandCategory[] {
  const present = new Set(commands.map((c) => c.category));
  const known = CATEGORY_ORDER.filter((c) => present.has(c));
  const others = Array.from(present).filter((c) => !CATEGORY_ORDER.includes(c));
  return [...known, ...others];
}

/** Garde uniquement les cartes des domaines cochés (aucun coché = aucune carte). */
export function filterByCategories(
  commands: CommandEntry[],
  selected: ReadonlySet<CommandCategory>
): CommandEntry[] {
  return commands.filter((c) => selected.has(c.category));
}

/**
 * Sélection de départ : celle mémorisée si elle contient au moins un domaine connu,
 * sinon tous les domaines cochés.
 */
export function initialSelection<T extends string>(stored: unknown, all: readonly T[]): Set<T> {
  if (Array.isArray(stored)) {
    const known = stored.filter((x): x is T => all.includes(x as T));
    if (known.length > 0) return new Set(known);
  }
  return new Set(all);
}

export function sameSelection(
  selected: ReadonlySet<CommandCategory>,
  categories: CommandCategory[]
): boolean {
  return selected.size === categories.length && categories.every((c) => selected.has(c));
}

export interface LevelProgress {
  level: DifficultyLevel;
  total: number;
  mastered: number;
  unlocked: boolean;
}

/** Progression par niveau et plus haut niveau débloqué pour un ensemble de cartes. */
export function computeLevelProgress(
  commands: CommandEntry[],
  masteryMap: Record<string, CommandMastery>
): { levels: LevelProgress[]; unlockedLevel: DifficultyLevel } {
  const levels: LevelProgress[] = ([1, 2, 3] as DifficultyLevel[]).map((level) => {
    const list = commands.filter((c) => c.difficulty === level);
    return {
      level,
      total: list.length,
      mastered: list.filter((c) => isMastered(masteryMap[c.id])).length,
      unlocked: level === 1,
    };
  });

  let unlockedLevel: DifficultyLevel = 1;
  for (let i = 1; i < levels.length; i++) {
    const prev = levels[i - 1];
    const prevDone = prev.total === 0 || prev.mastered / prev.total >= UNLOCK_RATIO;
    if (!prev.unlocked || !prevDone) break;
    levels[i].unlocked = true;
    unlockedLevel = levels[i].level;
  }
  return { levels, unlockedLevel };
}

/** Lecture / écriture tolérantes de la sélection dans localStorage. */
export function loadStored<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function saveStored(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // stockage indisponible (navigation privée, file://) : on ignore
  }
}
