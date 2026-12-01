# ROADMAP — Mother OS V2 (vision étendue, 2026-11-30)

Vision : environnement numérique personnel de travail, de connaissance et de création. Obsidian remplacé progressivement par Mother Memory ; son bridge reste disponible pour la transition. Fondation acquise (FIX-01..08, V05) : 312/312 tests, auth LAN, Tool Guard, Sonic V4, protections Quant/local-only intactes.

## Missions V14–V17 (à intégrer au tableau de bord)

| ID | Mission | Dépendances | Mode | Livrable |
|---|---|---|---|---|
| V14 | Asset Store | V05 contrats | PLAN puis BUILD | originaux immuables, hash, versions, dérivés, provenance, sauvegardes chiffrées |
| V15 | Mother Photo Lab | V05, V14 | PLAN puis BUILD | recette import RAW/EXIF/planches, non destructif |
| V16 | Mother Darkroom | V15 | PLAN puis BUILD | inversion négatifs, Pen demi-format, planches, procédés alternatifs (dérivés) |
| V17 | Creative Lab | V14-V16, Sonic (V10) | PLAN puis BUILD | recettes créatives reproductibles (photo×Strudel×visuels) |

## Ordre recommandé
V14 (Asset Store) en contrats d'abord, puis V15 (Photo Lab), V16 (Darkroom), V17 (Creative Lab). Memory = V08 (pas de duplication). Obsidian remplacé progressivement par Mother Memory (bridge conservé pendant la transition) ; Google Drive = référence des notes uniquement pendant la transition, puis Mother autonome. Cockpit V07 = hôte UI (endpoint `/api/modules`).

## Orientation « système connecté » (2026-11-30)

Création de nouveaux ateliers suspendue temporairement ; consolidation accès données / installation / connexion machines (voir `MOTHER-CONNECTED-SYSTEM.md`) :

| Lot | Mission | État |
|---|---|---|
| LOT 1 | V08B Vault Connect — coffres montables lecture seule | ✅ livré + **coffre réel SuperIA-Vault monté RO** (Live Memory) |
| LOT 2 | V06B Mother Connect — machines, appairage, mTLS, supervision | ✅ livré (`feat/mother-v2-connect`) |
| LOT 3 | V18 Mother Installer — profils, install idempotente, rollback | ✅ livré + qualifié (V18B) + staging 3230 validé (V18C) |
| LOT 4 | Gateway — séparation UI/API/admin/Internet | à faire |

**RC1 (2026-11-30)** : V05, V05B, V06, V07/V07B/V07C, V08, V09, V08B, V06B, V18/V18B/V18C + Live Memory livrés sur `integration/mother-os-v2` (tag `v2.0.0-rc.1`). V14-V17 planifiés. Voir MOTHER-V2-STATUS.md.

## Contrats communs à définir dès V05
Étendre `Permission` et le registre de modules : `mother-memory`, `photo-lab`, `darkroom`, `creative-lab`, `asset-store` ; contrats `DocumentStore`, `SearchIndex`, `AssetStore`, `DerivativeJob`, `ProvenanceRecord`, `CreativeRecipe` (voir chaque étude). Règles : originaux jamais en Git, Drive autorité jusqu'à validation, inférence 100 % locale, auth/SSRF/Tool Guard inchangés.

## Jalons de validation
Chaque mission : PLAN (étude) → validation architecturale opérateur → BUILD sur branche dédiée → qualification (tests + recette physique) → revue. Aucun déploiement, aucune exposition Internet avant V12.

**RC2 (2026-12-01)** : branche `integration/mother-os-v2-rc2`, tag `v2.0.0-rc.2`. Convergence Knowledge Studio + ThinkPad, Sonic Studio autonome (recette Chromium 12/12, CSP `/sonic` dédiée), Vault Doctor corrigé (cycle 12/12), installateur dual mode (systemd + utilisateur sans sudo), distributions re-signées avec Sonic embarqué, staging 3230 mis à jour avec backup/rollback (coffre réel read-only préservé). **363/363 tests**. Voir `rapports/RC2-OBSIDIAN-INDEPENDENCE.md`.


**V14 Asset Store (2026-12-01, `feat/mother-v2-asset-store`)** : première livraison — backend local SSD + contrats V05B + API + UI Desktop, 370/370 tests, recette 5/5. Photo Lab (V15) préparé (audit LibRaw/ExifTool/libvips, import RAW/EXIF non destructif). Voir MOTHER-ASSET-STORE.md et MOTHER-PHOTO-LAB-PREP.md.

**V15 Photo Lab (2026-12-01, `feat/mother-v2-photo-lab`)** : première livraison réelle — import non destructif + EXIF + worker sharp/libvips + UI + recettes non destructives, 381/381 tests, recette Chromium 8/8, perfs mesurées. V16 Darkroom préparé (FilmRoll). Voir MOTHER-PHOTO-LAB.md et rapports/V15-PHOTO-LAB.md. RC6 du plan Cloud.

**V15B RAW Engine (2026-12-01, `feat/mother-v2-photo-raw-engine`)** : LibRaw WASM réel (raw-develop isolé), réglages photo qualifiés, TIFF16, 389/389 tests, benchmarks mesurés. V16 Darkroom reste bloqué tant que le moteur RAW n'est pas revu par l'opérateur. Voir rapports/V15B-RAW-ENGINE.md.

**PC fixe Pop!_OS (2026-12-01, `workstation/pop-os-v2`)** : install permanent 3230 opérationnel (V15B), nav par familles, centre de contrôle réel, 390/390 tests, recette 23/23. V16 Darkroom en attente de revue opérateur du RAW. Voir rapports/POP-OS-LOCAL-QUALIFICATION.md.

**V16 Darkroom (2026-12-01, `feat/mother-v2-darkroom`)** : laboratoire argentique fonctionnel (pellicules, négatifs N&B, exports, diptyques), RAW pleine taille qualifiés, liens cassés 235→3, 397/397 tests. Expérimental : masque orange. Voir rapports/V16-DARKROOM.md.

## LINK-SECURITY-01 (2026-12-01, feat/link-security-01)

- État réel constaté : **Mother Cloud EN LIGNE** (`https://mu-th-ur-6001.duckdns.org/healthz` 200, cert Let's Encrypt valide, routes 401 sans auth, ports VPS 22/80/443/8000 seuls ouverts) ; LAN : PC fixe 8765/8766 joignables, 8767 mTLS peer-only, node-002 .128 injoignable actuellement.
- Qualification E2E des mTLS/enrôlement/tâches existants : **14/14 PASS** (invitation usage unique, approbation requise, heartbeat 403 avant approbation / cert étranger / après révocation, enqueue idempotent, tâche synthétique done, refus sans machine autorisée, aucun shell dans le worker).
- Docs : NETWORK-INVENTORY, TRUST-MODEL, DEVICE-ENROLLMENT, CERTIFICATE-LIFECYCLE, TASK-AUTHORIZATION, INCIDENT-RESPONSE, rapports/LINK-SECURITY-01.md.
- Résiduel : Coolify UI :8000 exposé sur l'IP (restriction proposée, pare-feu non modifié sans validation) ; test Cloud→PC fixe réel en attente des credentials opérateur ; transition basic auth → sessions signées (LOT 8) à implémenter côté core.

## NETWORK-EXPANSION-02 (2026-12-01, feat/nostromo-infra-01)

- Doctrine nœuds autonomes : démarrage hors ligne 10 ms (testé), routage local/distante avec
  repli local ou annonce d'indisponibilité (jamais d'attente infinie), découverte mDNS LAN
  jamais autorisante, durcissement télémétrie (source LLM = MessageEvent seul). 411/411 tests.
- Cloud : TLS OK mais backend en redéploiement (aucune réponse 443) — recette distante à refaire.
- Docs : docs/mother/NETWORK-OFFLINE.md + rapport NETWORK-EXPANSION-02.md.
