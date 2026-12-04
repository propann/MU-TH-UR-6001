/**
 * @file systems.ts
 * @description GAMMA-02 LOT 01 — Registre des systèmes du Mother Arcade Center.
 *
 * Structure extensible : ajouter une entrée ici suffit à faire apparaître une
 * nouvelle tuile dans le sélecteur 2x2 (aucune autre modification requise).
 *
 * États réels uniquement (règle NOSTROMO : aucun faux indicateur) :
 *  - 'available' : le système peut être lancé maintenant ;
 *  - 'planned'   : clairement signalé comme planifié, sans simulation de fonctionnalité.
 *
 * Chaque système possède son propre cycle de vie, ses paramètres et sa
 * persistance (namespace localStorage dédié). Un seul système actif à la fois.
 */

export type ArcadeSystemId = 'command-arcade' | 'network-rescue' | 'gameboy' | 'gba';

export type ArcadeSystemStatus = 'available' | 'planned';

export interface ArcadeSystem {
  id: ArcadeSystemId;
  /** Position dans la grille 2x2 (01..04). */
  slot: string;
  name: string;
  tagline: string;
  description: string;
  status: ArcadeSystemStatus;
  /** Nom de l'icône lucide-react utilisée pour le pictogramme. */
  icon: 'Gamepad2' | 'Network' | 'Smartphone' | 'Layers';
  /** Namespace localStorage réservé à ce système (persistance indépendante). */
  storageNamespace: string;
  /** Note affichée sur la tuile quand le système est planifié. */
  plannedNote?: string;
}

export const ARCADE_SYSTEMS: ArcadeSystem[] = [
  {
    id: 'command-arcade',
    slot: '01',
    name: 'Command Arcade',
    tagline: 'Mémorisation des commandes informatiques',
    description:
      'Jeu de frappe 16-bit : détruisez les paquets de commandes qui tombent en les tapant. ' +
      'Bibliothèque TSSR, 10 niveaux, file NEXT, scores et 12 musiques originales.',
    status: 'available',
    icon: 'Gamepad2',
    storageNamespace: 'tr9.',
  },
  {
    id: 'network-rescue',
    slot: '02',
    name: 'Network Rescue',
    tagline: 'Simulateur de dépannage réseau (futur)',
    description:
      'Cartographie réseau interactive, terminaux simulés Linux/Windows/Cisco, pannes DHCP, DNS, ' +
      'IPv4, VLAN et routage. Aucune commande réelle exécutée sur la machine.',
    status: 'planned',
    icon: 'Network',
    storageNamespace: 'mother.rescue.',
    plannedNote:
      'PLANIFIÉ — les scénarios de dépannage (ex-Missions) sont isolés et préservés pour ce futur chantier. Moteur non développé pendant GAMMA-02.',
  },
  {
    id: 'gameboy',
    slot: '03',
    name: 'Game Boy / Color',
    tagline: 'Émulation Game Boy & Game Boy Color (futur)',
    description:
      'Émulation navigateur (JavaScript/WebAssembly) des ROM locales. Voir docs/mother/ARCADE-EMULATION-STUDY-01.md. ' +
      'ROM, BIOS et sauvegardes restent sur la machine personnelle, jamais sur IONOS ni dans Git.',
    status: 'planned',
    icon: 'Smartphone',
    storageNamespace: 'mother.gb.',
    plannedNote:
      'PLANIFIÉ — étude d\'intégration réalisée (ARCADE-EMULATION-STUDY-01), aucun moteur choisi ni intégré avant validation.',
  },
  {
    id: 'gba',
    slot: '04',
    name: 'Game Boy Advance',
    tagline: 'Émulation Game Boy Advance (futur)',
    description:
      'Interface dédiée autour d\'un moteur GBA (voir étude). Contrat commun d\'intégration partagé avec GB/GBC. ' +
      'ROM de test/homebrew uniquement pour la future qualification.',
    status: 'planned',
    icon: 'Layers',
    storageNamespace: 'mother.gba.',
    plannedNote:
      'PLANIFIÉ — même étude que Game Boy/Color ; deux interfaces distinctes, contrat commun.',
  },
];

export const ARCADE_SYSTEM_BY_ID = new Map(ARCADE_SYSTEMS.map((s) => [s.id, s]));
