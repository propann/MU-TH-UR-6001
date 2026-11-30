# MOTHER LIVE MEMORY — rapport de mission

Date : 2026-11-30. Branche : `feat/mother-v2-first-contact`. Mode : BUILD contrôlé, instances isolées (recette 3220, staging installé 3230). Aucun service historique (3210/8765) touché. Aucun déploiement. Aucun trading. Aucun accès à des secrets.

## 1. Objectif et décision opérateur

Monter le véritable coffre Obsidian validé (`/home/azoth/GoogleDrive/SuperIA-Vault`, remote `gdrive:SuperIA-Vault`) en lecture seule dans Mother, récupérer la veille RSS, connecter le contexte IA local, et qualifier l'ensemble.

## 2. Commandes réellement exécutées

- Audit coffres (lecture seule) : `rclone lsd/lsf/lsl/size gdrive:`, `find` local ciblé, `mount`, stat de mtimes. Rapport : `VAULT-AUDIT.md` (commit `f84a840`).
- Recette 3220 : `POST /api/vaults/unmount {"id":"vault-bcb3b16aa434"}` (coffre synthétique retiré de l'interface, fichiers conservés), `POST /api/vaults/mount {"path":"/home/azoth/GoogleDrive/SuperIA-Vault","mode":"read-only"}`, `POST /api/vaults/default {"id":"vault-9047cc5cd151"}`, `POST /api/vaults/vault-9047cc5cd151/scan` → **200, 685 fichiers indexés** (hors répertoires dotfiles : 843 objets au total dont `.obsidian` 31 et `.rss-dashboard-data` 102), `POST /api/watch/import/vault-rss` → **100 flux importés, 15 catégories**.
- Staging 3230 (build neuf copié dans `/tmp/mother-thinkpad-stage`, processus redémarré) : mêmes opérations → montage OK, défaut OK, scan **200, 685 fichiers**, import RSS **100 flux**.
- Vérifications API sur données réelles : tree racine, `GET /api/docs/file` (frontmatter `Accueil SuperIA.md`), `backlinks` (3 backlinks), `search "Freqtrade"` (5 résultats dont `Projets/Quant Core — console de trading Freqtrade.md`), `attachment` PNG **200 image/png 22003 o** et PDF **200 application/pdf 341124 o**, `recent` depuis l'index (TP 23 en tête).
- Tests : `node --test tests/*.test.mjs` → **353/353 PASS** (350 existants + 2 FUSE + 1 import RSS Dashboard).
- Recettes Chromium (headless, `CHROME_BIN=/snap/bin/chromium`) : `vault-smoke.mjs` ALL PASS ; recette live Memory+Watch (script `/tmp/live-memory-smoke.mjs`) **ALL PASS** avec captures (`/tmp/mother-v2-recette/captures/live-memory-*.png`, `live-watch-feeds.png`).
- Intégrité : manifest taille+mtime avant/après identique + sha256 identiques sur 819 fichiers (voir §6).

## 3. Modifications de code (commit séparé)

- `src/web/vault-manager.ts` : disponibilité réelle (`statSync`) ; `list()` async avec `files`/`scannedAt` issus du cache d'index local ; coffre par défaut persistant (`vaults.json` au format `{vaults, defaultVault}`, migration depuis l'ancien tableau) ; `setDefault()` ; `scan()` refuse (503) et **préserve l'index** si le montage est indisponible ; `recent()` depuis l'index ; `unmount()` efface un défaut fantôme.
- `src/web/routes/vaults.ts` : `GET /api/vaults` (statut réel), `POST /api/vaults/default`.
- `src/web/routes/docs.ts` : `/api/docs/recent` sur coffre monté = index local (jamais d'écriture dans le coffre read-only).
- `src/web/watch/engine.ts` : `importRssDashboard()` (lecture seule de `.rss-dashboard-data/data.json` : url, titre, dossier→catégorie, doublons ignorés).
- `src/web/routes/watch.ts` + `server.ts` : `POST /api/watch/import/vault-rss {vault}` (data.json, repli OPML racine).
- `apps/mother-desktop/src/Memory.tsx` : ouverture directe du coffre par défaut (une seule fois au chargement), badges « montage disponible/indisponible », « lecture seule », compteur de fichiers + date de dernière indexation, boutons « Définir par défaut » et « Réindexer ».
- Tests : `tests/vault-fuse.test.mjs` (nouveau), `tests/mother-watch.test.mjs` (import RSS Dashboard), `apps/mother-desktop/tests/vault-smoke.mjs` (générique, monte son propre coffre synthétique).

## 4. Résultats de qualification

| Élément | Résultat |
|---|---|
| Suite Super IA | 353/353 PASS |
| Montage lecture seule 3220 + 3230 | OK, écriture 403 (tests) |
| Index réel | 685 fichiers, liens/backlinks OK |
| Pièces jointes réelles | PNG/PDF servis, bons MIME |
| Recherche réelle | OK (« Freqtrade ») |
| Veille RSS | 100 flux / 15 catégories importés (originaux non modifiés) |
| Recette Chromium Memory/Watch | ALL PASS (captures produites) |
| Instance 3230 | `/healthz` OK, `/desktop` 200, coffre monté par défaut, 685 fichiers indexés |

## 5. Écarts fonctionnels Obsidian → Mother (à documenter aussi dans VAULT-COMPATIBILITY.md)

- `Documents récents` : calculés depuis l'index local (mtime) et non depuis `.meta/recent.json` (jamais écrit dans le coffre monté).
- `Corbeille`, `versions`, `journal` : disponibles uniquement sur le coffre `memory` (read-write) ; un coffre monté read-only les refuse (403) — conforme.
- Filtres RSS par mots-clés du plugin RSS Dashboard : non repris individuellement ; les réglages globaux Mother Watch (`excludeKeywords`, `preferFrench`, budgets) s'appliquent. Les états lus/favoris des articles seront réappliqués au premier refresh des flux.
- Callouts Obsidian (`> [!warning]`) : rendus comme citation simple dans l'aperçu.

## 6. Intégrité du coffre et incertitudes

- **Intégrité prouvée** : manifest taille+mtime avant/après identique, et **sha256 identiques sur les 819 fichiers** du coffre entre la baseline (avant montage) et la vérification après toutes les opérations Mother. Le coffre n'a subi aucune modification.
- Parcours FUSE lents : scan complet ~25 min, recherche plein texte ~2 min, images volumineuses jusqu'à ~1 min. Le cache rclone VFS accélère les lectures suivantes. Non bloquant, documenté.
- `rclone check` complet non exécuté (coût) ; la synchronicité local/remote a été vérifiée par échantillonnage de mtimes (identiques).

## 7. Recommandations

- Ne jamais monter ce coffre en read-write depuis Mother V2 (Google Drive reste la source de vérité, Obsidian écrit directement).
- Planifier un rescan périodique léger (ex. toutes les heures) plutôt qu'à chaque ouverture de page.
- Prévoir un cache local de contenu pour la recherche plein texte afin d'éviter les parcours FUSE répétés.
- Ne pas lancer de refresh RSS réel sans validation réseau opérateur (les 100 flux sont importés, aucun article encore téléchargé).
