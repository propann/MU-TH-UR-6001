# Convention Strudel V1 — Sonic Lab / Mother / Obsidian

Moteur qualifié pour synthèse locale : Core, Mini, Tonal, Webaudio et Transpiler 1.0.1 ; Superdough 1.0.1. Pas de changement de dépendances dans cette convention.

## Code
- Fragment : une expression autonome `note(...)`, `n(...)`, `s(...)` ou `stack(...)`. Les modificateurs seuls appartiennent à Effets et doivent être appliqués à une piste, jamais joués isolément.
- Morceau : `stack(...)` ; `setcps(BPM/240)` facultatif avant cette expression pour quatre temps par cycle.
- Pas de nouvelles pistes `$:`. Les anciennes formes simples sont adaptées au moment de la lecture ; les originaux restent intacts.
- Synthèses locales sine, triangle, square, sawtooth ; gain modéré par piste. Pas de CDN, réseau, sample inconnu, MIDI/OSC automatique, widgets dépendants du REPL non qualifiés.
- Un fragment ne change pas le tempo global. Un morceau complet peut le définir.

## Markdown et classement
Un fichier par création dans Strudel/<catégorie>/ ; morceaux complets dans Strudel/morceaux/. Un seul bloc clôturé `strudel` (maximum 12000 caractères). Les anciennes notes restent lisibles. Métadonnées canoniques : title, category, bpm (null si inconnu), key, redige_par, date, moteur, format: strudel-v1, valide: false. Ne passer valide à true qu'après écoute et arrêt réels. Les créations IA restent brouillons sans exécution automatique.

Exemple :

```markdown
---
title: "Signal nocturne"
category: "Mélodies"
bpm: null
key: "C:minor"
redige_par: manuel
date: 2026-11-26
moteur: strudel 1.0.1
format: strudel-v1
valide: false
---
```

Puis un bloc de code `strudel` contenant `n("0 2 4 7").scale("C:minor").s("triangle").gain(.15)`.

## Visualisation
Mesure passive du signal audio, indépendante de la lecture. dBFS RMS estimés à partir des échantillons, pas de mesure acoustique SPL. Oscilloscope et spectre ne doivent jamais simuler un son absent. En cas de panne de visualisation, préserver le transport audio.

## Migration
Ne pas modifier automatiquement les fichiers historiques. Tester la lecture avant validation. Cette convention est la référence du dépôt ; sa copie dans le coffre doit être faite explicitement après vérification de la convention existante.
