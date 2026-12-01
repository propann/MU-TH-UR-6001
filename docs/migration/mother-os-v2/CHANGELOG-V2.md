# CHANGELOG — Mother OS V2

## v2.0.0-rc.2 — 2026-12-01 (`integration/mother-os-v2-rc2`, tag `v2.0.0-rc.2`)

### Convergence RC2 (Knowledge Studio + ThinkPad)
- 5 commits ThinkPad intégrés sans conflit (kit install, route `/sonic`, Node ≥ 22.5, Sonic embarqué) ; routes Knowledge Studio préservées. 363/363 tests.
- **Sonic Studio autonome** dans Mother Desktop : iframe `/sonic` sandboxée, CSP dédiée (`unsafe-eval` scoping Strudel, `frame-ancestors 'self'`), recette Chromium **12/12** (ready, PLAY/UPDATE/STOP, 0 exception, 0 ressource externe, traversée 404).
- **Vault Doctor** : 3 bugs corrigés (ENOENT `clean-done.json`, empreinte manifeste non vérifiée, restore trop strict) ; cycle backup→clean→restore **12/12** sur coffre synthétique ; plan de nettoyage du coffre réel non destructif.
- **Installateur dual mode** : systemd (sudo ponctuel) + **utilisateur sans sudo** (`install-user.sh`, autostart, réinstall idempotente avec backup, uninstall conservant les données) — testé en bac à sable.
- **Distributions RC2 re-signées** (amd64 `7270e44b…`, arm64 `1fc46587…`) avec moteur Sonic embarqué dans tous les profils Core.
- **Staging 3230 mis à jour** avec sauvegarde complète + rollback ; identité, coffre réel read-only (685 fichiers) et veille préservés. Services 3210/8765/3220 untouchés.
- Rapport : `rapports/RC2-OBSIDIAN-INDEPENDENCE.md`.

## v2.0.0-rc.1 — 2026-11-30 (`integration/mother-os-v2`, tag `v2.0.0-rc.1`)

### Fondation sécurité (FIX-01 … FIX-08)
- CI stabilisée (chemin Node portable, workflows, versions cohérentes), 267→353 tests verts.
- Entrée web sécurisée (loopback par défaut), authentification Bearer LAN (génération/rotation/révocation, comparaison sécurisée).
- Durcissement réseau : SSRF, Host/Origin, limites, CSP progressive ; consolidation des protections historiques (sandbox, change guard, gitleaks CI).
- Convergence Tool Guard (sélection outils ≠ autorisation) et Sonic Native V4 (transport Play/Stop/Update, sandbox iframe).

### Construction V2
- **V05** Mother Core modulaire + `GET /api/modules` (registre modules/capacités).
- **V05B** contrats créatifs (AssetStore, DocumentStore, Photo Recipe…), modules `planned`.
- **V06/V06B** Mother Link V2 + Mother Connect (identité machine, appairage mTLS, invitations à usage unique, registre, supervision Desktop).
- **V07/V07B/V07C** Mother Desktop (Vite/React, 15 espaces, design Nostromo, recette Chromium multi-résolutions).
- **V08 + P1** Mother Memory (éditeur Markdown, conflits, versions, corbeille, journal) ; entrée LAN Obsidian désactivée par défaut en V2.
- **V09** Mother Watch (RSS/Atom, OPML, dédoublonnage, budgets, SSRF-safe).
- **V08B + Live Memory** Vault Connect : coffre réel `/home/azoth/GoogleDrive/SuperIA-Vault` monté **lecture seule** par défaut sur 3220 et 3230, 685 fichiers indexés, disponibilité FUSE réelle, index conservé en cas de panne (503), **100 flux RSS importés** depuis `.rss-dashboard-data`, intégrité sha256 prouvée (819 fichiers identiques).
- **V18/V18B/V18C** installateur multiplateforme (profils Workstation/Compute/Server/Edge/Gateway, .deb amd64+arm64, ZIP Windows, manifeste signé ed25519, rollback), staging ThinkPad validé sur le port 3230 hors dépôt Git.

### Invariants préservés
Inférence 100 % locale · Quant read-only/dry-run · mTLS Mother Link · auth LAN Bearer · SSRF/Host/Origin/CSP · Tool Guard · aucun secret en Git · services historiques 3210/8765 inchangés · aucun déploiement · aucun trading réel.

## V14 Asset Store — 2026-12-01 (`feat/mother-v2-asset-store`)

- Moteur métier séparé du backend : `StorageBackend` (interface) + `LocalSsdBackend` (SSD local, racine explicite hors coffre, écritures atomiques, originals SHA256 immuables).
- Contrats V05B implémentés : descripteurs, provenance, versions de métadonnées, recherche lexicale, associations projet, file de jobs de dérivés (recettes validées, sans exécution de code), manifeste de sauvegarde par empreintes.
- API `/api/assets/*` (loopback) + espace Asset Store dans Mother Desktop ; module `asset-store` actif dans `/api/modules`.
- Qualification : 7 nouveaux tests (370/370 PASS), API live OK sur 3220, recette Chromium UI 5/5, perf documentaire < 10 ms.
- Dérivés images délibérément non simulés (worker V15 Photo Lab requis) ; préparation Photo Lab documentée (MOTHER-PHOTO-LAB-PREP.md).

## V15 Photo Lab — 2026-12-01 (`feat/mother-v2-photo-lab`)

- Moteurs réels : sharp 0.35.6/libvips 8.18.8 (optionnel), parseur EXIF pur TS ; benchmark (6000×4000 : thumb 19 ms, preview 66 ms, export 220 ms).
- Import non destructif (formats par octets magiques : jpeg/png/webp/tiff/dng/cr2/orf), dédup SHA256, EXIF (appareil/objectif/ISO/ouverture/vitesse/focale/date/copyright/ICC), batch.
- Worker jobs réels : metadata-extract, thumbnail, preview, image-export, contact-sheet ; raw-develop explicitement indisponible sans LibRaw.
- UI Photo Lab (3 colonnes + pellicule + barre haute, zoom/clavier/note/favori/comparaison/histogramme), réglages non destructifs en recettes versionnées ; recette Chromium 8/8.
- Audit Asset Store (LOT 0) : bug de concurrence corrigé + 4 tests. **381/381 tests PASS**.
- Docs : MOTHER-PHOTO-LAB.md, PHOTO-PROCESSING-ENGINE.md, RAW-IMPORT.md, PHOTO-RECIPE.md, COLOR-MANAGEMENT.md, FILM-DARKROOM-PREP.md, rapports/V15-PHOTO-LAB.md.

## V15B RAW Engine — 2026-12-01 (`feat/mother-v2-photo-raw-engine`)

- Moteur RAW réel : libraw-wasm 1.6.0 (WASM précompilé, ISC, zéro compilation) en optionalDependency, worker thread isolé + processus fils pour les jobs (timeout kill, annulation, RSS /proc).
- raw-develop réel (DNG/NEF/RW2 décodés en pixels, 2,5 s / 284 Mo RSS sur DNG 3474×2314) ; CR3/RW2 ajoutés à la détection ; jamais d'aperçu JPEG vendu comme RAW.
- Réglages photo : exposition EV, température K, teinte, hautes lumières, ombres, points noir/blanc, netteté, débruitage — validés par bornes, testés ; courbes non implémentées = refusées.
- TIFF 16 bits (writer maison qualifié) ; mosaïque capteur 16 bits réelle ; originaux SHA256 vérifiés avant/après.
- UI : presets, copie de réglages, multi-sélection (Maj), export par lot, aperçu en cache.
- **389/389 tests PASS** ; recette live 3220 OK. Docs : RAW-ENGINE-ARCHITECTURE, LIBRAW-PACKAGING, PHOTO-PIPELINE-PRECISION, PHOTO-FORMAT-COMPATIBILITY, PHOTO-LAB-BENCHMARKS, rapports/V15B-RAW-ENGINE.md.

## PC fixe Pop!_OS — workstation locale (2026-12-01, `workstation/pop-os-v2`)

- Installation permanente remplacée sur 3230 : paquet autonome `~/.local/share/mother-pop-os` (V15B + pop-os), sans sudo, autostart + raccourci menu, sauvegardes `.bak-*`.
- Navigation par familles (KNOWLEDGE/CREATIVE/ENGINEERING/SYSTEM), navigation clavier ↑/↓, modules non prêts clairement « planned ».
- Centre de contrôle Diagnostics : `/api/system/overview` mesures réelles + export JSON local.
- ExifTool 13.11 installé en utilisateur et embarqué ; garde-fou scan FUSE repris du ThinkPad.
- 390/390 tests, recette Chromium 23/23 PASS, Go OK. Coffre GoogleDrive monté read-only par défaut sur 3230.

## V16 Darkroom — 2026-12-01 (`feat/mother-v2-darkroom`)

- Mother Darkroom fonctionnel : pellicules (24x36/18x24), import scan, détection de cadres, N&B (inversion, niveaux, contraste, densité, gamma, histogramme), exports JPEG/PNG/TIFF16, planches-contact, diptyques demi-format. Masque orange = expérimental.
- RAW pleine taille qualifiés (CR2 5D II/5DS, CR3 M50, ORF E-M5, DNG) : décodage réel wasm + comparaison natif (~5-7x plus rapide).
- Liens cassés du coffre : 235 -> 3 (résolveur : pièces jointes, ancres internes, URL-decoding, placeholders).
- 397/397 tests ; recette API 10/10 + UI 9/9 sur 3220 ; 3230 mis à jour avec sauvegardes.

## V17 Creative Lab — 2026-12-01 (`feat/mother-v2-creative-lab`)

- Creative Lab fonctionnel : projets multimédias (V05B étendu), composition graphique (calques, A4/A3, rendu PNG réel), photobook multipage + export PDF réel, liaison Sonic (lecture synchronisée, pas d'export vidéo fictif), suggestions IA 100 % locales et validées.
- RAW : priorité au moteur natif LibRaw (MOTHER_LIBRAW_BIN, helper libraw-ppm.cpp) — natif ~3x plus rapide que le WASM en test réel ; WASM en repli.
- 402/402 tests ; recette API 9/9 + UI Chromium 13/13 sur 3220 ; 3230 mis à jour (données préservées).

## NOSTROMO-01 Design Foundation — 2026-12-01 (`feat/mother-nostromo-foundation`)

- Tokens source unique (palette phosphore NOSTROMO, thème neutre photo, reduced-motion), contrastes WCAG testés automatiquement.
- Bibliothèque SVG native data-driven (10 composants, démo explicitement marquée).
- Command Deck comme page d'entrée (Ctrl+K, présence vectorielle réelle, derniers docs/projets/connexions).
- Moteur Presence : états dérivés du backend uniquement, aucun faux indicateur. Voix Web Speech opt-in OFF par défaut.
- 405/405 tests ; recette Chromium 3220 25/25 (3 résolutions + reduced-motion, ~4 s, heap 2 Mo) ; 3230 maj.

## NOSTROMO-03 Presence & Voix V2 — 2026-12-01 (`feat/mother-nostromo-foundation`)

- Presence V2 : 4 modes persistés, intensité modulée, curseur de streaming, texte jamais bloqué, sécurité backend-only.
- Voice V2 : chaîne locale réelle piper1-gpl 1.8.0 + fr_FR-siwis (WAV vérifié), Web Audio (EQ/compression/résonance/modulation), presets NOSTROMO/OPERATOR/SILENT, VoiceLab + STOP immédiat + Scope réel.
- Command Deck V2 : communication dominante, bandeau système réel. Port 3000 identifié (quantapex, non touché), doublon 1168083 arrêté réversiblement, test V18B stabilisé (ports éphémères).
- 405/405 tests ; scénarios 15/15 sur 3220 ; 3230 maj (voix OK, 719 docs).
