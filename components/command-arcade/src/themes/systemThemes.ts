import type { CommandCategory, ShortcutSystem } from '../engine/types';

/**
 * @file systemThemes.ts
 * @description Charte chromatique 16-bit par système et domaine TSSR — Azoth Création.
 * Attribue une couleur néon haute lisibilité distincte à chaque OS et catégorie,
 * partagée entre la Bibliothèque, l'Arcade, l'Entraînement, les Raccourcis et la Fiche Joueur.
 */

export interface SystemColorTheme {
  /** Nom lisible de la couleur dans la documentation. */
  colorName: string;
  /** Code hexadécimal principal haute visibilité sur fond sombre `#0D0E1B`. */
  hex: string;
  /** Classe Tailwind de texte principal. */
  textClass: string;
  /** Classe Tailwind de bordure active / accentuation. */
  borderClass: string;
  /** Classe Tailwind pour fond actif des onglets / boutons (texte foncé `#060710`). */
  activeBgClass: string;
  /** Classe Tailwind de carré indicateur pixel art. */
  swatchBgClass: string;
  /** Classe Tailwind de fond léger teinté pour badges / encarts. */
  tintBgClass: string;
}

/**
 * Construit un thème à partir d'une couleur. Les classes Tailwind sont écrites en entier
 * dans le fichier généré : Tailwind ne détecte pas les classes construites dynamiquement,
 * d'où la liste explicite TAILWIND_SAFELIST plus bas.
 */
function theme(colorName: string, hex: string): SystemColorTheme {
  return {
    colorName,
    hex,
    textClass: `text-[${hex}]`,
    borderClass: `border-[${hex}]`,
    activeBgClass: `bg-[${hex}] text-[#060710]`,
    swatchBgClass: `bg-[${hex}]`,
    tintBgClass: `bg-[${hex}]/12`,
  };
}

/** Couleurs officielles des domaines / systèmes de commandes. */
export const COMMAND_CATEGORY_THEMES: Record<CommandCategory, SystemColorTheme> = {
  'Linux Admin': {
    colorName: 'Vert Émeraude',
    hex: '#4ADE80',
    textClass: 'text-[#4ADE80]',
    borderClass: 'border-[#4ADE80]',
    activeBgClass: 'bg-[#4ADE80] text-[#060710]',
    swatchBgClass: 'bg-[#4ADE80]',
    tintBgClass: 'bg-[#4ADE80]/12',
  },
  'Réseau & Routage': {
    colorName: 'Cyan Fibre',
    hex: '#22D3EE',
    textClass: 'text-[#22D3EE]',
    borderClass: 'border-[#22D3EE]',
    activeBgClass: 'bg-[#22D3EE] text-[#060710]',
    swatchBgClass: 'bg-[#22D3EE]',
    tintBgClass: 'bg-[#22D3EE]/12',
  },
  'Cisco IOS (Switch)': {
    colorName: 'Orange Console',
    hex: '#FB923C',
    textClass: 'text-[#FB923C]',
    borderClass: 'border-[#FB923C]',
    activeBgClass: 'bg-[#FB923C] text-[#060710]',
    swatchBgClass: 'bg-[#FB923C]',
    tintBgClass: 'bg-[#FB923C]/12',
  },
  'Cisco IOS (Routeur)': theme('Teal Routeur', '#2DD4BF'),
  'Wireshark & Analyse': theme('Fuchsia Paquet', '#E879F9'),
  'Windows Server': theme('Ciel Serveur', '#7DD3FC'),
  'Support Poste Windows': theme('Acier Support', '#94A3B8'),
  'Scripts Bash': theme('Lime Script', '#A3E635'),
  'Virtualisation & Sauvegarde': theme('Bronze Sauvegarde', '#D4A373'),
  'Supervision & Journaux': theme('Citron Alerte', '#FDE047'),
  'Sécurité & Pare-feu': {
    colorName: 'Corail Défense',
    hex: '#FB7185',
    textClass: 'text-[#FB7185]',
    borderClass: 'border-[#FB7185]',
    activeBgClass: 'bg-[#FB7185] text-[#060710]',
    swatchBgClass: 'bg-[#FB7185]',
    tintBgClass: 'bg-[#FB7185]/12',
  },
  'Windows & AD': {
    colorName: 'Bleu Windows',
    hex: '#60A5FA',
    textClass: 'text-[#60A5FA]',
    borderClass: 'border-[#60A5FA]',
    activeBgClass: 'bg-[#60A5FA] text-[#060710]',
    swatchBgClass: 'bg-[#60A5FA]',
    tintBgClass: 'bg-[#60A5FA]/12',
  },
  PowerShell: {
    colorName: 'Indigo Cobalt',
    hex: '#818CF8',
    textClass: 'text-[#818CF8]',
    borderClass: 'border-[#818CF8]',
    activeBgClass: 'bg-[#818CF8] text-[#060710]',
    swatchBgClass: 'bg-[#818CF8]',
    tintBgClass: 'bg-[#818CF8]/12',
  },
  'macOS CLI': {
    colorName: 'Argent Platine',
    hex: '#E2E8F0',
    textClass: 'text-[#E2E8F0]',
    borderClass: 'border-[#E2E8F0]',
    activeBgClass: 'bg-[#E2E8F0] text-[#060710]',
    swatchBgClass: 'bg-[#E2E8F0]',
    tintBgClass: 'bg-[#E2E8F0]/12',
  },
  'Services & Conteneurs': {
    colorName: 'Or Docker',
    hex: '#FBBF24',
    textClass: 'text-[#FBBF24]',
    borderClass: 'border-[#FBBF24]',
    activeBgClass: 'bg-[#FBBF24] text-[#060710]',
    swatchBgClass: 'bg-[#FBBF24]',
    tintBgClass: 'bg-[#FBBF24]/12',
  },
  'Omarchy & Hyprland': {
    colorName: 'Violet Néon',
    hex: '#C084FC',
    textClass: 'text-[#C084FC]',
    borderClass: 'border-[#C084FC]',
    activeBgClass: 'bg-[#C084FC] text-[#060710]',
    swatchBgClass: 'bg-[#C084FC]',
    tintBgClass: 'bg-[#C084FC]/12',
  },
  'IA & LLM CLI': {
    colorName: 'Magenta Neural',
    hex: '#F472B6',
    textClass: 'text-[#F472B6]',
    borderClass: 'border-[#F472B6]',
    activeBgClass: 'bg-[#F472B6] text-[#060710]',
    swatchBgClass: 'bg-[#F472B6]',
    tintBgClass: 'bg-[#F472B6]/12',
  },
};

/** Couleurs officielles des 4 systèmes de raccourcis clavier. */
export const SHORTCUT_SYSTEM_THEMES: Record<ShortcutSystem, SystemColorTheme> = {
  'Omarchy (Hyprland)': COMMAND_CATEGORY_THEMES['Omarchy & Hyprland'],
  'Linux & Terminal': COMMAND_CATEGORY_THEMES['Linux Admin'],
  'Windows 11': COMMAND_CATEGORY_THEMES['Windows & AD'],
  macOS: COMMAND_CATEGORY_THEMES['macOS CLI'],
};

const FALLBACK_THEME: SystemColorTheme = {
  colorName: 'Cyan Arcade',
  hex: '#38BDF8',
  textClass: 'text-[#38BDF8]',
  borderClass: 'border-[#38BDF8]',
  activeBgClass: 'bg-[#38BDF8] text-[#060710]',
  swatchBgClass: 'bg-[#38BDF8]',
  tintBgClass: 'bg-[#38BDF8]/12',
};

/** Retourne le thème chromatique associé à un domaine ou système de commandes. */
export function getCategoryTheme(category: string): SystemColorTheme {
  if (category in COMMAND_CATEGORY_THEMES) {
    return COMMAND_CATEGORY_THEMES[category as CommandCategory];
  }
  if (category.startsWith('Raccourcis · ')) {
    const sys = category.replace('Raccourcis · ', '');
    if (sys in SHORTCUT_SYSTEM_THEMES) {
      return SHORTCUT_SYSTEM_THEMES[sys as ShortcutSystem];
    }
  }
  return FALLBACK_THEME;
}

/** Retourne le thème chromatique associé à un OS de raccourcis clavier. */
export function getShortcutSystemTheme(system: string): SystemColorTheme {
  if (system in SHORTCUT_SYSTEM_THEMES) {
    return SHORTCUT_SYSTEM_THEMES[system as ShortcutSystem];
  }
  return FALLBACK_THEME;
}

/** Classes Tailwind écrites en entier pour les thèmes construits avec theme() (ne pas supprimer). */
export const TAILWIND_SAFELIST = [
  'text-[#2DD4BF] border-[#2DD4BF] bg-[#2DD4BF] bg-[#2DD4BF]/12',
  'text-[#E879F9] border-[#E879F9] bg-[#E879F9] bg-[#E879F9]/12',
  'text-[#7DD3FC] border-[#7DD3FC] bg-[#7DD3FC] bg-[#7DD3FC]/12',
  'text-[#94A3B8] border-[#94A3B8] bg-[#94A3B8] bg-[#94A3B8]/12',
  'text-[#A3E635] border-[#A3E635] bg-[#A3E635] bg-[#A3E635]/12',
  'text-[#D4A373] border-[#D4A373] bg-[#D4A373] bg-[#D4A373]/12',
  'text-[#FDE047] border-[#FDE047] bg-[#FDE047] bg-[#FDE047]/12',
];
