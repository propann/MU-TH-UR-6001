# MU-TH-UR 6001 — Mother Watch — livraison BETA (2026-12-04)

Branche : `feat/mother-watch-veille-quotidienne` (base `develop` @ 68e33ca). **Aucun merge effectué** — la fusion vers develop/main relève de la validation humaine (règle dépôt), coordination Alpha à sa main.

## LOT 01 — État des lieux
Rapport détaillé : `WATCH-AUDIT-2026-12-04.md` (même dossier). Anomalie principale trouvée : `webFetch` rejetait les content-types `application/rss+xml` / `application/atom+xml` → ~60 % des vrais flux en erreur.

## LOT 02 — Veille optimisée
- **Correctif transport** (`src/web/server.ts`) : `webFetch` accepte désormais `application/rss+xml`, `application/atom+xml`, `application/feed+json`, `text/xml`, tout `application/*+xml|json` ; en-tête `Accept` élargi. SSRF inchangé (DNS épinglé, IPs privées refusées, redirections revalidées).
- **Migration catégories V2** (`store.ts`, rejouée à chaque ouverture, idempotente) : anciens dossiers emoji Obsidian → 10 centres d'intérêt (`linux-os`, `reseaux-tssr`, `cybersecurite`, `ia-locale`, `dev`, `electronique`, `radio-lora`, `photo`, `musique-synthes`, `economie-trading`) + `reserve`. **Aucun abonnement supprimé** ; les 48 flux « 90 — Réserve (manuel) » passent inactifs (0 actif), leurs articles conservés. Budgets par catégorie recalculés sur les nouveaux slugs. États lus/favoris/archives préservés.
- **Seed OPML** `components/super-ia/config/mother-watch-seed.opml` : 108 flux (100 anciens + 8 nouvelles sources FR vérifiées en direct le 2026-12-04 : Next INpact, 01net, Developpez.com, Silicon, Framboise314, Minimachines, ActuIA, UnderNews), groupés par catégorie, réserve à part.
- **Base opérateur** `~/.mother-thinkpad/watch.sqlite` migrée (backup `/tmp/watch.sqlite.bak-20261204`) : 100 flux, 52 actifs, 90 articles conservés.
- Flux morts identifiés (403/404/410/HTML/XML malformé : Les Numériques, op-forums, op1repacker, LeMagIT, Forum PJRC, Reddit, Fortinet, CNX, Proxmox vide…) : **conservés**, majoritairement en réserve/inactifs, erreur journalisée par flux (`lastError`) sans jamais bloquer l'actualisation globale.

## LOT 03 — Frontend (réécrit)
`apps/mother-desktop/src/Watch.tsx` + `api.ts` (+`apiGetText`) : navigation par catégories avec compteurs de non lus, états Non lus/Tous/Favoris/Lus/Archives, recherche, **filtres par source et par langue**, **vue compacte/détaillée**, actualisation manuelle (globale ou par flux), **gestion des abonnements** (ajout avec catégorie, activation/désactivation, recatégorisation, désabonnement), **import/export OPML**, ouverture de l'article original, **marquage lu individuel ou collectif** (« Tout marquer comme lu » sur le filtre courant), sauvegarde vers Mother Memory conservée. Textes techniques retirés.
Nouvelles routes API : `POST /api/watch/feeds/update`, `POST /api/watch/items/state` (collectif), `GET /api/watch/categories`, filtre `lang` sur `GET /api/watch/items`.

## LOT 04 — Qualification (vraies données, 2026-12-04)
- **Tests unitaires/intégration** : 425/425 PASS (`node --test tests/*.test.mjs`), dont 13/13 `mother-watch.test.mjs` (nouveaux : content-types flux, migration V2 idempotente, OPML imbriqué, routes update/state/filtres).
- **Recette API sur vrais flux** (recette isolée `127.0.0.1:3299`, seed 108 flux) : **16/16 PASS** — import OPML 108, 60 flux actifs, **152 articles récupérés en 52 s** (4/60 flux en erreur seulement, contre ~60/100 avant correctif), **dédup 0 ajout** au 2e refresh, filtres langue (fr=119/en=33, soit ~78 % FR), catégorie, source, recherche, favori, marquage collectif (40 lus), désactivation flux, export OPML 108 flux, **persistance au redémarrage** (abonnements + 152 articles + états).
- **Recette Chromium headless** (`/desktop` servi par le serveur) : **12/12 PASS**, 0 exception JS, 8 captures dans `docs/captures/watch-2026-12-04-*.png` (liste non lus, catégorie Cybersécurité 40 articles, vue détaillée, filtre FR, article ouvert avec lien original, tout-marquer-lu 5→0, favoris, abonnements).

## LOT 05 — Livraison
- Livrable intégrable par Alpha : cette branche (code + tests + seed + rapports + captures). Recette reproductible : recette isolée (`startWebServer` port dédié, home isolé) → import `config/mother-watch-seed.opml` → `POST /api/watch/refresh` → navigation `http://127.0.0.1:<port>/desktop` → Watch.
- **Fonctions terminées** : tout LOT 03 + LOT 02 ci-dessus.
- **Limitations connues** : plafond `dailyCap` 30/jour par défaut (réglage, relevé à 500 pendant la qualification) ; résumés IA locaux toujours désactivés par défaut (409, sur demande explicite uniquement) ; `apps/mother-desktop/tests/watch-smoke.mjs` (V09) cible l'instance 3220 avec l'ancienne UI et n'a pas été rejoué ici ; articles des flux réserve restent sous la catégorie « reserve » ; aucune IA de filtrage (conforme au cahier).
- **Non fait / hors périmètre** : aucune modification du coffre Obsidian/Drive (lecture seule), aucune intervention Arcade/Photo, aucune touche à la production IONOS, aucun merge, aucun push.
