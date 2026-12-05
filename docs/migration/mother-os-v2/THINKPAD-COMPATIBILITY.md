# THINKPAD — compatibilité Obsidian ↔ Mother Desktop, et écarts Sonic

Date : 2026-11-30. Branche `workstation/thinkpad-v2`. Comparaisons effectuées en **lecture seule** ; le plugin SuperIA Bridge 1.16.0 du coffre n'a **pas** été modifié.

## 1. Coffre documentaire (Mother Memory vs Obsidian)

| Fonction | Obsidian + coffre Drive | Mother Desktop (live 3230) | Écart |
|---|---|---|---|
| Arborescence, notes, dossiers | natif | `/api/docs/tree` OK | — |
| Frontmatter, tags | natif | parsé (`Accueil SuperIA.md`) | — |
| Wikilinks / backlinks | natif | backlinks résolus via index (685 fichiers) | OK |
| Recherche plein texte | plugin search | `/api/docs/search` OK (12 résultats « Freqtrade") | latence FUSE (voir diagnostics A3) |
| Images / PDF | natif | `/api/docs/attachment` PNG 200 `image/png` | OK (PDF idem côté branche) |
| Édition / corbeille / versions | natif (rw) | **refusé en read-only (403) par design** | conforme : Drive reste source de vérité, Obsidian écrit |
| Brouillons IA (Inbox) | plugin | `vault-draft` sur coffre `memory` (rw local) uniquement | conforme |
| Détection modifs externes | sync Drive | scan incrémental + `available` FUSE | OK (A3 sur la latence) |

## 2. Veille RSS (Mother Watch vs plugin rss-dashboard)

| Élément | rss-dashboard (coffre) | Mother Watch (live) | Écart |
|---|---|---|---|
| OPML / abonnements | `📥 Veille RSS — import.opml` + `.rss-dashboard-data` | **100 flux / 15 catégories importés** (lecture seule) | — |
| Catégories | dossiers | conservées | — |
| Filtres mots-clés individuels | oui (par flux) | non repris ; réglages globaux (`excludeKeywords`, budgets) | à parifier si besoin |
| Favoris / états de lecture | `user-state.json` | réappliqués au premier refresh | refresh non lancé (attente validation réseau) |
| Préférence francophone | — | `preferFrench: true` | OK |
| Filtrage par IA | optionnel | `summaryEnabled: false` par défaut | conforme à l'ordre (pas d'IA systématique) |

## 3. Sonic — comparaison V4 vs Bridge 1.16.0 vs 1.13.0 (lecture seule)

| Fonction | Bridge 1.13.0 (dépôt) | Bridge 1.16.0 (coffre) | Sonic Native V4 (`integrations/sonic-repl`, branche) | Mother Desktop live |
|---|---|---|---|---|
| Moteur Strudel autonome (Vite, CSP, iframe sandbox) | non | embarqué (`sonic-engine.html` 1,14 Mo) | **oui** (66/66 tests) | espace `sonic` = **planned** |
| Mixeur / faders / canaux | non | oui (`sonic-studio-mixer`…) | oui (`src/mixer.js`) | non câblé |
| Projets multi-partitions (`sonic-project-v1`) | non | oui | oui (`src/project.js`) | non câblé |
| Sample bank / corpus local | non | oui | oui (`src/sample-bank.js`, corpus `~/.superia/sonic-lab`) | non câblé |
| Auto-Mix / génération Mother | non | oui | oui (profil d'écriture externalisé `SONIC_WRITING_PROFILE`) | non câblé |
| Transport PLAY/STOP/UPDATE | non | oui | oui | — |

**Corrections / travaux à préparer pour l'agent principal (liste) :**

1. Câbler l'espace `sonic` du Desktop : servir `sonic-repl/dist/sonic-engine.html` (ou build Vite) depuis le cockpit V2, sans iframe Obsidian — cf. FIX-07 Phase D. **Fait localement sur `workstation/thinkpad-v2`** : route `/sonic` dans `src/web/server.ts` (200, traversal bloqué) + moteur embarqué dans le paquet staging → http://127.0.0.1:3230/sonic. Reste à faire côté agent principal : remplacer l'espace « planned » du Desktop par une vue embarquant `/sonic` (iframe sandboxée comme dans le bridge).
2. Conserver la posture de sécurité du moteur : iframe `sandbox="allow-scripts"`, CSP `default-src 'none'`, postMessage `origin === 'null'` canal `sonic-v2`, STOP complet.
3. Ne **pas** réimporter le bridge 1.16.0 complet dans Git (contient des parcours privés) ; récupérer seulement les correctifs utiles (métadonnées projet `redige_par`, garde « 1 bloc projet / 30 000 o », snippets Strudel validés) — revue faite, voir CONVERGENCE-THINKPAD.md §2.
4. Corpus/samples : dépendre de `~/.superia/sonic-lab` (présent sur le poste principal) ; prévoir un chemin configurable côté ThinkPad + audit `scripts/audit-sonic-vault.mjs`.
5. Chat musical : mode `music-chat` exige contexte isolé (pas d'historique/coffre) — déjà en place côté serveur (`400 Composition : contexte isolé obligatoire`).

## 4. IA — transports

| | Obsidian historique | Mother Connect (futur) | État ThinkPad |
|---|---|---|---|
| Transport | HTTP `192.168.2.132:8765/ia/` (mode obsidian) | mTLS via agent mother-link (`SUPERIA_MOTHER_LINK_TARGETS`, certs ca/cert/key, empreinte épinglée) | 8765 joignable (15 modèles) ; mTLS en attente d'appairage (invitation prête) |
| Auth | jeton LAN `/api/obsidian/token` (loopback) | appairage + heartbeats signés, révocation | identité `mother-core` créée ; aucune machine appairée encore |
| Ne pas confondre | entrée Obsidian 8765 | transport Mother Connect | documenté ; aucun chevauchement de ports |

## 5. Quant — compatibilité

Console QuantCore existante (serveur 8765, `dry_run: true`, 0 trade) lue en **lecture seule** par Mother (`trading-read`, `quant-read`, 9 outils quant whitelistés). Aucun ordre possible depuis Mother ; aucun bot démarré localement. Backtests : autorisés uniquement en conteneur séparé (plan L6), non exécutés ici.

## 6. Photo Lab — inventaire local (préparation, sans développement)

| Outil | Présent | Version | Usage prévu |
|---|---|---|---|
| ExifTool | oui | 12.76 | métadonnées EXIF/IPTC/XMP |
| GPhoto2 | oui | 2.5.28 (+libgphoto2 2.5.31) | import boîtiers/caméras |
| LibRaw | oui (lib `libraw.so.23`) | 0.21.2 | lecture RAW (pas de CLI `dcraw`/`rawtherapee`) |
| ImageMagick | oui | 6.9.12 | conversions, vignettes |
| lcms2 | oui (lib + `lcms2-utils`) | 2.14 | gestion profils ICC |
| OpenCV | libs seules (`libopencv_core 4.6`) | 4.6.0 | pas de binding python `cv2` installé |
| libvips / vips CLI | **non** | — | à installer si besoin (rapide) |
| Python PIL + numpy | oui | 10.2 / 1.26.4 | scripts de traitement |

Capacités machine : 12 cœurs (Ryzen 5 7535U), 14,7 Go RAM (~7,6 Go dispo), iGPU **AMD Radeon 680M** (Rembrandt) — pas de GPU discret, ROCm non validé ; délégation traitement lourd vers PC RTX (192.168.2.132) ou Xeon prévue par l'architecture. Stockage photo configurable : proposition `~/Images/PhotoLab` (ou chemin configurable via settings Mother) — **aucune photographie personnelle importée**.
