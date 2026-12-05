# Rapport V06B — Mother Connect (LOT 2)

- **Base** : `feat/mother-v2-connect` depuis `bd046ab`. Mode BUILD CONTRÔLÉ.
- **Arrêt au critère demandé** : deux identités éphémères réellement appairées en environnement isolé (boucle locale) ✅.

## Phase A — Audit (réutilisation documentée dans MOTHER-CONNECT.md)

Mother Link Go fournit déjà : identités ECDSA auto-signées + empreintes (`pairing.go`), registre d'enrollment explicite non modifiable par le réseau (`registry.go`), mTLS, scan/télémétrie/inventaire. V06 TS réutilise le registre de capacités V06. Aucune seconde infrastructure concurrente créée.

## Phase B — Identité et appairage (livré, testé)

- `IdentityStore` : paire ECDSA P-256, manifeste signé, empreinte SHA256, clé 0600 — **jamais transmise** (testé).
- Invitations temporaires à usage unique (TTL 10 min) : expirée → 403, réutilisée → 403 (testés).
- Appairage avec vérification de signature + empreinte ; approbation explicite opérateur ; heartbeats signés (timeout 90 s → HORS LIGNE) ; révocation immédiate (heartbeat 403) ; reconnexion = ré-appairage + ré-approbation ; registre persistant `connect/machines.json` (0600, rechargement testé).
- Identité inconnue/forgée → 401/403 (testés).

## Phase C — Desktop

Espace **System** (`Connect.tsx`) : identité locale, création d'invitations, machines avec état réel, version d'agent, empreintes, capacités, approuver/révoquer. Recette Chromium sur 3220 : machine `recette-node` appairée en réel, **EN LIGNE**, version affichée — capture `v06b-connect.png`, smoke ALL PASS (copié dans le dépôt).

## Phase D — Préparation installateur

Manifeste versionné + 5 profils + `planInstall` (dry-run) ; CLI `mother-installer.mjs` avec `doctor`/`status`/`plan`/`profiles` fonctionnels, `install|update|rollback` verrouillés (exit 3). Aucune installation sur les vraies machines. Commandes exactes par machine (ThinkPad/Xeon/Windows/Pi) documentées dans MOTHER-CONNECT.md.

## Phase E — Connexion au monde

`NETWORK-ARCHITECTURE.md` : séparation UI/API/admin/transports/Internet, recommandation **WireGuard autonome** (hub VPS IONOS) vs Tailscale (dépendance control plane), aucune exposition directe des ports internes. Aucun déploiement VPS effectué.

## Phase F — Qualification

- **341/341 tests** (338 + 3 nouveaux `mother-connect.test.mjs`), recette Chromium ALL PASS, migration OK, Go test+vet OK, `git diff --check` OK.
- Instance recette 3220 actualisée ; appairage réel vérifié par API et par l'UI (machine en ligne).

## Contraintes respectées

Aucune modification de production, aucune ouverture de port Internet, aucun moteur de trading, aucun push, LOT 3/4 non démarrés (hors préparation documentaire demandée). Arrêt pour revue opérateur.
