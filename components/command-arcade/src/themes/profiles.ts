// ARCADE-01 LOT 3 — Profils graphiques de la salle d'arcade.
// Indépendants du catalogue pédagogique (systemThemes.ts gère les couleurs de
// catégories de commandes ; ici on ne change que l'habillage de l'interface).
// Trois profils : Debian (rouge/rose, terminal rétro), Kali (bleu/noir,
// cybersécurité), NOSTROMO (noir/vert phosphore, SF industrielle).

export type ArcadeProfileId = 'debian' | 'kali' | 'nostromo';

export interface ArcadeProfile {
  id: ArcadeProfileId;
  label: string;
  description: string;
  /** Attribut posé sur le conteneur racine : [data-profile="..."] */
  cssVars: Record<string, string>;
}

export const ARCADE_PROFILES: ArcadeProfile[] = [
  {
    id: 'debian',
    label: 'Debian',
    description: 'Rouge & rose, terminal rétro — ambiance distribution Linux historique.',
    cssVars: {
      '--arcade-bg': '#1a0b12',
      '--arcade-panel': '#2a0f1a',
      '--arcade-accent': '#e11d48',
      '--arcade-accent-2': '#fb7185',
      '--arcade-text': '#ffe4e6',
      '--arcade-border': '#9f1239',
    },
  },
  {
    id: 'kali',
    label: 'Kali',
    description: 'Bleu & noir, ambiance cybersécurité — habillage audit/offensif.',
    cssVars: {
      '--arcade-bg': '#05070d',
      '--arcade-panel': '#0b1220',
      '--arcade-accent': '#2563eb',
      '--arcade-accent-2': '#60a5fa',
      '--arcade-text': '#dbeafe',
      '--arcade-border': '#1e3a8a',
    },
  },
  {
    id: 'nostromo',
    label: 'NOSTROMO',
    description: 'Noir & vert phosphore, science-fiction industrielle — profil Mother.',
    cssVars: {
      '--arcade-bg': '#060a07',
      '--arcade-panel': '#0b120d',
      '--arcade-accent': '#22c55e',
      '--arcade-accent-2': '#4ade80',
      '--arcade-text': '#dcfce7',
      '--arcade-border': '#14532d',
    },
  },
];

export const DEFAULT_PROFILE: ArcadeProfileId = 'nostromo';

const STORAGE_KEY = 'arcade_profile_v1';

export function loadArcadeProfile(): ArcadeProfileId {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw === 'debian' || raw === 'kali' || raw === 'nostromo' ? raw : DEFAULT_PROFILE;
  } catch {
    return DEFAULT_PROFILE;
  }
}

export function saveArcadeProfile(id: ArcadeProfileId): void {
  try { localStorage.setItem(STORAGE_KEY, id); } catch { /* stockage indisponible */ }
}

export function profileVars(id: ArcadeProfileId): Record<string, string> {
  return ARCADE_PROFILES.find((p) => p.id === id)?.cssVars ?? ARCADE_PROFILES[2].cssVars;
}
