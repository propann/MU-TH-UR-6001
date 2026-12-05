# RAPPORT NOSTROMO-01 — Design Foundation (PC fixe, 2026-12-01)

Branche : `feat/mother-nostromo-foundation` (base `feat/mother-v2-creative-lab` @ e958a15).

## Bilan par LOT

| LOT | Résultat |
|---|---|
| 0 — Continuité | ✅ V17 publiée (e958a15), branche créée, MOTHER-DESIGN-SYSTEM.md (V07) lu comme base HIG |
| 1 — Audit machine | ✅ inventaire réel (doc `NOSTROMO-01-AUDIT-MACHINE.md`) : 3210/8765 historique, 3220 recette, 3230 permanent, Ollama, mother-link, Freqtrade 8766 (non touché), **doublon 1168083 identifié** (retrait réversible `kill 1168083` proposé, non exécuté sans validation), port 3000 non identifié (non touché) |
| 2 — Recherche visuelle | ✅ NOSTROMO-MANIFESTO.md : film 1979 (phosphore, trames, hiérarchie) vs propositions modernes (WCAG, palette étendue) distingués ; identité originale, **aucune ressource du film embarquée** |
| 3 — Vector system | ✅ `vector/Nostromo.tsx` : 10 composants SVG natifs data-driven, prop `demo` explicite, aria-labels |
| 4 — Tokens | ✅ `tokens.css` source unique, palette NOSTROMO, thème neutre photo, focus, reduced-motion ; **contrastes WCAG testés automatiquement** (405/405) |
| 5 — Command Deck | ✅ page d'entrée par défaut : Reprendre/Rechercher/Créer/Chat dominant/Ateliers, présence vectorielle réelle, derniers docs+projets+connexions, palette Ctrl+K clavier |
| 6 — Presence | ✅ `presence.ts` : états dérivés UNIQUEMENT du backend, streaming facultatif sans jamais bloquer le texte, aucun faux indicateur |
| 7 — Voix | ✅ prototype Web Speech **OFF par défaut**, stop réel, aucun micro, aucune transmission externe, aucune dep Core ; étude Piper/eSpeak/WebSpeech/WebAudio/SSML dans MOTHER-VOICE.md |
| 8 — Moteurs | ✅ CREATIVE-ENGINE-CANDIDATES.md (ART, RapidRAW, LibRaw, libvips, Inkscape, FFmpeg) — étude seule, aucune intégration |
| 9 — Qualification | ✅ 405/405 tests ; **recette Chromium 3220 : 25/25 PASS** (1600×1000, 1280×800, 900×700+reduced-motion ; palette Ctrl+K, nav ↑/↓, chargement ~4,0 s, heap JS ~2 Mo) ; 3230 mis à jour (8 .bak, bundle NOSTROMO servi 200) |
| 10 — Docs | ✅ 6 docs design + 1 recherche + audit + ce rapport ; push GitHub |

## Anomalies corrigées en recette

- Crash React #31 (objet machines rendu comme enfant) et crash `split` sur `/api/docs/recent` (tableau de chaînes) — corrigés, rejoués 25/25.

## Restes / anomalies

- Test V18B flaky (conflit port 39210) : passe au rerun.
- Doublon pid 1168083 toujours en vie (retrait proposé, en attente validation opérateur).
- Port 3000 : propriétaire non identifié, non touché.
- Voix « semi-robotique » : rate 1.0 + nettoyage markdown seulement ; traitement Web Audio (EQ/compression) non livré.

SHA branche : voir `git log origin/feat/mother-nostromo-foundation -1`. Aucun trading, aucune suppression, IONOS non touché.

## Suite référentiel docs/nostromo-foundation (commit 3baf8e5)

- Audit élargi : docker Quant 8766/8787/8790, `superia-web.service` (user, 3210/8765), mother-link 8767, autostart, staging /tmp — LEGACY-DECOMMISSION (propositions réversibles uniquement, pid 1168083 candidat).
- INSTALLED-VERSIONS : Node 22.23.4, Go 1.27.4, ExifTool 13.11, Ollama 0.40.16, bundle 3230 `index-BLaeB3gC.js`.
- Recette HIG 3220 : **16/16 PASS** à 800×600 / 1366×768 / 1920×1080 / 2560×1440 + captures PNG, ~4,2 s, heap 2 Mo, aucun débordement horizontal.
- 3230 : arrêt propre, **rollback depuis `.bak-*` testé (200 OK) puis restauration** ; données préservées (719 docs).
- Docs référentiel complétées : COMPONENT-INVENTORY, INTERACTION-PATTERNS, KEYBOARD-SHORTCUTS, ACCESSIBILITY, USABILITY-TESTS ; AGENTS.md intègre le référentiel NOSTROMO.
