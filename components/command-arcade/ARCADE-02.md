# ARCADE-02 — Real Strudel Audio Engine (rapport)

Base : `feat/mother-command-arcade`. Aucune modification de Sonic Studio ni de Mother Desktop.

## LOT 1 — Moteur audio réel
- `src/audio/strudelEngine.ts` : moteur **Strudel réel** réutilisant les mêmes interfaces et
  versions que Sonic Studio (`@strudel/core/mini/tonal/webaudio/transpiler` 1.0.x,
  `core.evalScope` + `core.repl` + `webaudioOutput`), avec déclarations typées (`strudel.d.ts`).
- Patterns corrigés et validés : 10 événements joués réellement (plus de `.play("$")` ni de
  `setcpm`/`setcps` — non exposés par le REPL 1.0.1 ; tempo relatif via `fast/slow`).
- Un seul pattern actif à la fois (stop du précédent à chaque transition) ; aucun eval de code
  utilisateur (chaînes statiques versionnées uniquement).

## LOT 2 — Conversion musicale
- Inventaire mesuré (ffprobe) des 12 MP3 dans `MUSIQUES.md` : durée, BPM/tonalité estimés,
  structure, instruments, rôle. Provenance : compositions originales Azoth Création →
  **transcription autorisée**, réalisée dans `src/audio/strudelSymphonies.ts` (rythme, basse,
  mélodie, harmonie) — transcriptions fidèles, pas des remplacements.
- Fichiers originaux préservés dans `musique/` (versionnés, **retirés du build final**).

## LOT 3 — Audio dynamique
- Événements réellement associés aux vues du jeu (menu, game-start, boss, danger, victory,
  game-over, pause en boucles Strudel ; bonnes/mauvaises réponses, combo en effets soundFx).
- Transitions musicales (stop+play), volumes musique/effets indépendants, mute, STOP immédiat
  sans aucune relance automatique, reprise uniquement volontaire (boutons Réglages).

## LOT 4 — Recette Chromium (headless, build dist/)
`tests/arcade-recette.mjs` : **10/10 PASS, 0 requête externe** — profils Debian/NOSTROMO,
déblocage audio après interaction réelle (AudioContext `running`, pattern `menu` actif),
transition vers `boss` sans erreur, STOP (`stopped=true`), reprise volontaire, hors ligne.

## LOT 5 — Nettoyage
- MP3 retirés du build (`musicPlayer` n'embarque plus `/musique/*`) : **dist 9,4 Mo → 2,8 Mo**,
  0 MP3 embarqués. Recette re-jouée verte sur le build allégé.

## Limites
- BPM des patterns exprimés en tempo relatif (cps par défaut du REPL), valeurs nominales
  documentées en métadonnée. Headless : la "production audio réelle" est vérifiée via
  AudioContext + pattern actif, pas à l'oreille.
