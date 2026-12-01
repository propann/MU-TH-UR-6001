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

## Orientation « private cloud » (2026-12-01)

Google Drive n'est plus destiné à rester le stockage documentaire principal. Construction d'une infrastructure privée personnelle (WireGuard hub IONOS, stockage sur Pi 5 NVMe, migration réversible, synchro hors ligne, sauvegardes restic, gateway). Étude livrée sur `feat/mother-private-cloud-study` — **aucun service modifié avant validation du plan** :

| Lot | Mission | Livrable d'étude | État |
|---|---|---|---|
| LOT 1 | Réseau WireGuard hub VPS IONOS | `WIREGUARD-ARCHITECTURE.md` | ✅ étude livrée |
| LOT 2 | Mother Storage (Pi 5 NVMe) | `MOTHER-STORAGE.md` | ✅ étude livrée |
| LOT 3 | Migration réversible Google Drive | `GOOGLE-DRIVE-EXIT-PLAN.md` | ✅ étude livrée |
| LOT 4 | Mode hors ligne (Syncthing vs natif) | `OFFLINE-SYNC.md` | ✅ étude livrée |
| LOT 5 | Sauvegardes restic (local + IONOS chiffré) | `BACKUP-AND-RESTORE.md` | ✅ étude livrée |
| LOT 6 | Mother Gateway (HTTPS interne, DNS privé, PWA) | `NETWORK-SECURITY.md` | ✅ étude livrée |
| LOT 7 | Profils Private Gateway / Storage Server / Mobile Client | extension `INSTALLATION-PROFILES.md` | ✅ planifié (build après validation) |

Synthèse : `ETUDE-PROFONDE-MOTHER-PRIVATE-CLOUD.md`. Ordre de build proposé : LOT 1 (labo puis hub IONOS) → LOT 7 → LOT 2 → LOT 5 → LOT 4 → LOT 3 (bascule uniquement après validation opérateur) → LOT 6. Règles maintenues : aucun port interne exposé, mTLS au-dessus de WireGuard, inférence 100 % locale, Google Drive conservé comme référence jusqu'à validation complète, aucune suppression Drive, un seul moteur de synchro, VPN/synchro ≠ sauvegarde.

**RC2 (2026-12-01, branche `integration/mother-os-v2-rc2`)** : convergence Knowledge Studio + ThinkPad, Sonic Studio autonome dans Desktop (route `/sonic`, CSP dédiée `unsafe-eval` scoping, recette Chromium 12/12), Vault Doctor corrigé (cycle backup→clean→restore 12/12), installateur dual mode (systemd sudo + utilisateur sans sudo), distributions RC2 re-signées avec Sonic embarqué, suite **363/363 PASS**. LOT 6/7 RC2 (mise à jour 3230, publication/tag rc.2) en pause au profit de l'étude private cloud.

---

## Mise à jour architecturale — Mother Cloud / Coolify (addendum 2026-12-01)

**Décision opérateur** : Mother Cloud rejoint officiellement l'architecture Mother OS V2. Objectif : remplacer progressivement Google Drive par notre infrastructure privée, accessible depuis Internet et connectée à toutes nos machines (VPS IONOS, Raspberry Pi 5, PC fixe, Xeon, Windows RTX, ThinkPad, smartphone).

### Nouvelle roadmap par release candidate

| RC | Contenu | Missions historiques correspondantes |
|---|---|---|
| **RC2** (publiée 2026-12-01, tag `v2.0.0-rc.2`) | Knowledge Studio + indépendance Obsidian (Reader, Writer, Canvas, Graph, Library, Vault Doctor, Sonic autonome, Watch) | V07/V07B/V07C, V08, V08B, V09, V10, Knowledge Studio LOT 0-9, convergence ThinkPad |
| **RC3** | **Mother Cloud, Coolify, Gateway et réseau privé** : stack `components/mother-cloud` + `deploy/coolify`, WireGuard hub IONOS, séparation VPN/applications/admin/calcul | LOT CLOUD-00…CLOUD-06, V06B, V18, LOT 4 Gateway, V12 (étude) |
| **RC4** | **Mother Storage, Asset Store, synchronisation et sortie Google Drive** | V14 (Asset Store), LOT 2/V08B suite, CLOUD-04, CLOUD-05, Live Memory |
| **RC5** | **Connexion des machines et calcul distribué réel** | V06 (Mother Link V2, jobs distribués) |
| **RC6** | **Photo Lab, Darkroom et environnement créatif** | V15, V16, V17 |
| **RC7** | **Engineering et Quant** | V13 (Engineering Studio), V11 (Quant, read-only) |
| **V2.0** | Qualification générale et release stable | V01 (CI), qualification complète |

Les numéros de missions historiques (V01–V18, LOT 1–4) sont **conservés** et rattachés aux RC ci-dessus ; aucun renommage. Les études private cloud livrées le 2026-12-01 sur `feat/mother-private-cloud-study` alimentent RC3/RC4 (voir `ETUDE-PROFONDE-MOTHER-PRIVATE-CLOUD.md`, `WIREGUARD-ARCHITECTURE.md`, `MOTHER-STORAGE.md`, `GOOGLE-DRIVE-EXIT-PLAN.md`, `OFFLINE-SYNC.md`, `BACKUP-AND-RESTORE.md`, `NETWORK-SECURITY.md`).

Règles inchangées : aucun port interne exposé sur Internet, mTLS Mother Link au-dessus du VPN, inférence 100 % locale, Google Drive reste la source officielle jusqu'à validation de la bascule, aucune donnée personnelle dans Git, Quant read-only, aucun déploiement IONOS avant validation opérateur.
