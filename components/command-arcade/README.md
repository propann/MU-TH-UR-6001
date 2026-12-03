# MOTHER Command Arcade (ARCADE-01)

Salle d'arcade pédagogique TSSR autonome, extraite de `tr9-command-arena-17-nov-2026.zip`
(archive originale préservée hors dépôt : `~/tr9-archives/`). Aucune commande du joueur
n'est jamais exécutée. 100 % hors ligne : musiques MP3 embarquées, aucune dépendance CDN.

## Structure (séparation des responsabilités)
- `src/engine/` — moteur de jeu (App, types, sélection de decks, réglages)
- `src/catalog/` — catalogue de commandes TSSR (616 fiches) + encyclopédie
- `src/games/` — jeux Arcade (défense, drill, raccourcis, sélection de deck)
- `src/scenarios/` — missions de dépannage pas-à-pas
- `src/themes/` — profils graphiques Debian / Kali / NOSTROMO (indépendants du catalogue)
- `src/audio/` — adaptateur audio Arcade + patterns Strudel versionnés + 12 MP3 (`musique/`)
- `src/scores/` — profil joueur, XP, sessions

## Commandes
```bash
npm install
npm run dev       # http://localhost:5180
npm run build     # dist/ autonome (8,9 Mo, 12 MP3 embarqués)
npm run typecheck
```

## Profils graphiques (LOT 3)
Sélecteur en haut de l'interface : **Debian** (rouge/rose rétro), **Kali** (bleu/noir cyber),
**NOSTROMO** (vert phosphore). Persisté en localStorage, indépendant du catalogue.

## Audio (LOT 4)
- Événements : menu, game-start, correct-answer, wrong-answer, combo, danger, boss, victory, game-over, pause.
- `src/audio/strudelPatterns.ts` : sources Strudel originales versionnées, réutilisables dans Sonic Studio.
- Règles : démarrage audio uniquement après interaction utilisateur, volume réglable, mute,
  STOP immédiat sans aucune relance automatique, aucun eval de code utilisateur.

## Déploiement futur (non réalisé — hors périmètre de cette branche)
Docker/Coolify : servir `dist/` via une image nginx statique derrière la passerelle Mother
(same-origin, route `/arcade/`), HTTPS via Coolify. Aucun backend requis.

## Hors périmètre respecté
Mother Desktop, Sonic Studio, server.ts et la passerelle réseau non modifiés.
