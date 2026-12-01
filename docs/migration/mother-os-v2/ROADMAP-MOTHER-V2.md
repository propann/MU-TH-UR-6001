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

## Ajout session 5 ThinkPad (2026-12-01) — Mother Cloud foundation

- Branche dédiée `feat/mother-cloud-coolify` (base `workstation/thinkpad-v2` @ `fcd916e`) : paquet `components/mother-cloud/` (3 briques : gateway / storage / relay), testé localement en Docker (données synthétiques), docs `docs/mother-cloud/` (8 fichiers).
- **Coordination** : le PC fixe reste responsable de RC2 (`integration/mother-os-v2-rc2`, tag `v2.0.0-rc.2`) et Knowledge Studio (`feat/mother-v2-knowledge-studio`) — non modifiés ici. `feat/mother-private-cloud-study` existe côté dépôt — à fusionner/coordonner par l'agent principal.
- Cloud V1 = gateway basic-auth + volume + restic + WireGuard (sortant). **Aucun déploiement IONOS avant validation opérateur** ; apps Coolify existantes et pare-feu VPS inchangés.
- Sortie Google Drive : plan 7 étapes (`docs/mother-cloud/GOOGLE-DRIVE-EXIT-PLAN.md`), autorité d'écriture unique, aucune synchro de SQLite active, Drive intact pendant la transition.

## FIX-CLOUD-01 (2026-12-01, branche feat/mother-cloud-coolify)

Diagnostic des 3 échecs Coolify : (1) Base Directory → `/components/mother-cloud` + compose `/docker-compose.yml` ; (2) `${VAR:?...}` sur secrets → défauts sûrs, build-time.env sans secrets suffit ; (3) `runc PID from pipe: EOF` causé par `network_mode: service:mother-gateway` au recréation du gateway → supprimé, core sur `mother-private` seul, 0.0.0.0 conteneur (opt-in), aucun port hôte. Gateway image reproductible (Caddyfile embarqué, bcrypt runtime, refus sans hash). WG/backup en profils. Qualifié localement (simulation Coolify) : 356/356 tests, healthz 200, 401/200 auth, restarts indépendants, persistance volumes, rapport `docs/mother-cloud/rapports/FIX-CLOUD-01.md`. Domaine officiel : `mu-th-ur-6001.duckdns.org`. **Déploiement distant par l'opérateur — Mother Cloud non déclaré opérationnel sur IONOS.**
