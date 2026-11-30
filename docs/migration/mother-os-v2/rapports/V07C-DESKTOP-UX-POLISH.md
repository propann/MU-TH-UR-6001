# Rapport V07C — Desktop UX Polish

- **Base** : `feat/mother-v2-desktop`. Deux anomalies V07B corrigées + vérifications UX demandées.
- **Instance de recette** : 3220 actualisée (pid 849091, boucle locale, `SUPERIA_HOME=/tmp/mother-v2-recette/home`) ; services actifs 3210/8765 (pid 533309) inchangés.

## Corrections

| Anomalie V07B | Correctif | Fichier |
|---|---|---|
| À 800×600 la sidebar occupait toute la hauteur, contenu sous la ligne de flottaison | Media query `max-width: 800px` : sidebar compacte horizontale (hauteur mesurée = 24 % de la fenêtre), nav en ligne avec retour à la ligne, contenu directement visible | `apps/mother-desktop/src/styles.css` |
| Settings affichait « 127.0.0.1:3210 » codé en dur | Adresse dynamique `window.location.host` → affiche réellement `127.0.0.1:3220` sur la recette | `apps/mother-desktop/src/App.tsx` |
| (Détecté en vérification) la conversation chat était perdue à la navigation (composant démonté) | `ChatSpace` reste monté, masqué par `display:none` hors de l'espace chat — session conservée | `apps/mother-desktop/src/App.tsx` |
| Défilement des panneaux longs | `.panel { overflow-x: auto }` | `styles.css` |

## Vérifications (script CDP `/tmp/mother-v2-recette/verify-v07c.mjs` — ALL PASS)

- **Résolutions** 1920×1080, 2560×1440 (1440p), 1280×900, 800×600 : contenu visible, **aucun débordement horizontal** (`scrollWidth == clientWidth` partout). Captures `v07c-home-*.png`, `v07c-settings.png` dans `/tmp/mother-v2-recette/captures/`.
- **Clavier** : Tab atteint les boutons de navigation, Entrée active l'espace (focus « Home » → actif « Home »).
- **Session** : message de chat conservé après aller-retour Home → Chat.
- **Défilement indépendant** : zone `.messages` avec `max-height: 55vh` + scroll propre, page fixe (`scrollY=0`).
- **Isolation coffre/Inbox** : le processus de recette n'a ni `AZOTH_VAULT_PATH` ni `AZOTH_INBOX_PATH` (vérifié via `/proc/<pid>/environ`) → `configuredVault()` vide, aucun accès au coffre réel ; `control.sqlite`, `events.jsonl`, `backups/` tous sous `/tmp/mother-v2-recette/home`. Le service actif garde ses propres variables, non modifiées.

## Qualification

- Suite Super IA : **322/322 PASS**. Recette Chromium `browser-smoke.mjs` : **ALL PASS**.
- `git diff --check` : OK. Build Vite servi en direct sur 3220 (nouveau hash `index-DM7GeiBZ.js`).

## Contraintes respectées

Aucun changement des services actifs, aucune refonte graphique majeure, aucune fonctionnalité fictive, aucun push, aucun déploiement, V08 non démarré.
