/**
 * @file game.ts
 * @description Types et modèles de données de TR9 Command Arena (Azoth Création).
 */

/** Domaines techniques disponibles pour les commandes CLI et systèmes. */
export type CommandCategory =
  | 'Linux Admin'
  | 'Réseau & Routage'
  | 'Cisco IOS (Switch)'
  | 'Cisco IOS (Routeur)'
  | 'Wireshark & Analyse'
  | 'Windows Server'
  | 'Support Poste Windows'
  | 'Scripts Bash'
  | 'Virtualisation & Sauvegarde'
  | 'Supervision & Journaux'
  | 'Sécurité & Pare-feu'
  | 'Windows & AD'
  | 'PowerShell'
  | 'macOS CLI'
  | 'Services & Conteneurs'
  | 'Omarchy & Hyprland'
  | 'IA & LLM CLI';

/** Niveau de complexité d'une carte (1 = Fondamentaux, 2 = Intermédiaire, 3 = Avancé). */
export type DifficultyLevel = 1 | 2 | 3;

/** Segment anatomique d'une commande (binaire, option, argument ou pipe). */
export interface CommandToken {
  token: string;
  role: string;
  explanation: string;
}

/** Fiche complète d'une commande CLI intégrée au curriculum TSSR. */
export interface CommandEntry {
  id: string;
  command: string;
  category: CommandCategory;
  difficulty: DifficultyLevel;
  summary: string;
  tssrContext: string;
  tokens: CommandToken[];
  source: 'builtin';
  /** ARCADE-03 LOT 3 — champs enrichis (optionnels, rétrocompatibles). */
  syntax?: string;
  system?: string;
  example?: string;
  expected?: string;
  variants?: string[];
  commonErrors?: string[];
}

/** Statistiques de maîtrise persistées localement pour une commande. */
export interface CommandMastery {
  commandId: string;
  attempts: number;
  successes: number;
  errors: number;
  bestWpm: number;
  lastPracticed: number;
  charErrors: Record<string, number>;
}

/** Environnements pris en charge pour l'entraînement aux raccourcis clavier. */
export type ShortcutSystem =
  | 'Omarchy (Hyprland)'
  | 'Linux & Terminal'
  | 'Windows 11'
  | 'macOS';

/** Fiche d'un raccourci clavier et de son alias Arcade. */
export interface ShortcutEntry {
  id: string;
  system: ShortcutSystem;
  keys: string[];
  arcadeAlias: string;
  action: string;
  explanation: string;
  category: string;
  difficulty: DifficultyLevel;
}

/** Statistiques de maîtrise persistées pour un raccourci clavier. */
export interface ShortcutMastery {
  shortcutId: string;
  attempts: number;
  successes: number;
  errors: number;
  lastPracticed: number;
}

/** Entrée d'historique affichée dans l'activité récente de la Fiche Joueur. */
export interface SessionLogEntry {
  id: string;
  timestamp: number;
  mode: 'Arcade' | 'Commandes' | 'Raccourcis' | 'Scénarios';
  label: string;
  wpm?: number;
  accuracy: number;
  itemsCompleted: number;
}

/** Étape interactive d'un scénario de dépannage TSSR. */
export interface ScenarioStep {
  id: string;
  nodeLabel: string;
  prompt: string;
  objective: string;
  expectedCommand: string;
  acceptedAliases?: string[];
  simulatedOutput: string[];
  explanation: string;
  hint: string;
}

/** Scénario complet de panne réseau/système avec nœuds et console simulée. */
export interface TssrScenario {
  id: string;
  title: string;
  domain: string;
  difficulty: DifficultyLevel;
  briefing: string;
  nodes: { id: string; label: string; role: string }[];
  steps: ScenarioStep[];
}

/** Disposition matérielle du clavier utilisée pour les indices AZERTY/QWERTY. */
export type KeyboardLayoutType = 'AZERTY' | 'QWERTY';

/** Paramètres utilisateur persistés en `localStorage`. */
export interface GameSettings {
  keyboardLayout: KeyboardLayoutType;
  arcadeSpeed: number;
  soundMuted: boolean;
  simulateSuperWithAlt: boolean;
  musicEnabled: boolean;
  musicVolume: number;
  /** COMMAND-HERO : calibration de la latence audio (ms), persistée. */
  audioLatencyMs: number;
  /** GAMMA-02 LOT 04 : nombre de commandes visibles dans la file NEXT (0..5). */
  nextCount: number;
}

/** Vues de navigation de l'application. */
export type GameView =
  | 'ARCADE_CENTER'
  | 'MAIN_MENU'
  | 'ARCADE'
  | 'DRILL'
  | 'SHORTCUTS'
  | 'SCENARIOS'
  | 'ENCYCLOPEDIA'
  | 'PROFILE'
  | 'SETTINGS'
  | 'NETWORK_RESCUE'
  | 'GAMEBOY'
  | 'GBA';
