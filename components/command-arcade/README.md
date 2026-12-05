# MOTHER Arcade Center — Command Arcade V2 (GAMMA-02)

Espace arcade de Mother NOSTROMO regroupant quatre systèmes indépendants, servi
sous `/arcade/`. Aucune commande du joueur n'est jamais exécutée. 100 % hors ligne :
musiques MP3 embarquées, aucune dépendance CDN.

## Systèmes (sélecteur 2x2 — `src/arcade/`)

| Slot | Système | État |
|---|---|---|
| 01 | Command Arcade (mémorisation des commandes) | **Fonctionnel** |
| 02 | Network Rescue (dépannage réseau simulé) | Planifié — ressources préservées |
| 03 | Game Boy / Game Boy Color | Planifié — étude `docs/mother/ARCADE-EMULATION-STUDY-01.md` |
| 04 | Game Boy Advance | Planifié — même étude, contrat commun |

Un seul système actif à la fois ; au retour au sélecteur, boucles de jeu, événements
clavier et son sont arrêtés proprement. Navigation clavier (flèches + Entrée) et souris.

## Command Arcade V2

- Navigation réduite : **Bibliothèque**, **Arcade**, **Réglages** (+ Fiche Joueur).
  Entraînement, Missions et Logs sont retirés de la navigation ; leurs composants,
  scénarios et données restent dans `src/games/MuscleMemoryDrill.tsx`,
  `src/games/ShortcutTrainer.tsx` et `src/scenarios/ScenarioLab.tsx`, isolés pour
  Network Rescue (aucun contenu pédagogique détruit).
- Interface : HUD supérieur compact (score, combo, précision, bouclier), zone de
  combat centrale maximale sans défilement, panneau **NEXT COMMANDS** à droite,
  saisie en bas, lecteur musical compact, retour vers le Mother Arcade Center.
- File NEXT (`src/engine/nextQueue.ts`) : 5 commandes visibles par défaut, réglable
  de 0 à 5 (Réglages), ordre d'aperçu identique à l'ordre de spawn, aucun double
  tirage, pas de consommation en pause, réinitialisée au restart/niveau/catégorie.
- Profils graphiques Debian / Kali / NOSTROMO conservés. 12 musiques originales
  conservées (`musique/`).

## Structure

- `src/arcade/` — sélecteur Mother Arcade Center, registre des systèmes, vues planifiées
- `src/engine/` — types, sélection de decks, file NEXT (`nextQueue.ts`), réglages
- `src/catalog/` — catalogue de commandes TSSR (650 fiches) + encyclopédie
- `src/games/` — Arcade V2, panneau NEXT, composants d'entraînement isolés (Network Rescue)
- `src/scenarios/` — missions de dépannage isolées pour Network Rescue
- `src/themes/` — profils graphiques (indépendants du catalogue)
- `src/audio/` — 12 MP3 embarqués (`musique/`), lecteur, effets 16-bit
- `src/scores/` — profil joueur, XP, sessions

## Commandes

```bash
npm install
npm run dev        # recette : http://localhost:5180/arcade/
npm run build      # dist/ autonome (12 MP3 embarqués)
npm run preview    # http://localhost:5181/arcade/
npm run typecheck
npm test           # catalogue (node --test) + moteur file NEXT
node tests/arcade-recette.mjs   # recette Chromium headless (CHROME_BIN=...)
```

## Hors périmètre respecté (GAMMA-02)

Chantier photographique (Gamma-01), Mother Link, Ollama, IONOS et Mother Desktop
non modifiés. Aucun nouveau framework. Network Rescue non développé. Aucun moteur
d'émulation intégré. Aucune ROM ni BIOS dans Git.
