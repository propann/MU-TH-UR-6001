# CHANGELOG — Mother OS V2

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

## Addendum 2026-12-01 — Mother Cloud / Coolify

- Nouvelle roadmap : RC2 (publiée, `v2.0.0-rc.2`) → RC3 Mother Cloud/Coolify/Gateway/réseau privé → RC4 Storage/Asset Store/sortie Google Drive → RC5 calcul distribué → RC6 Photo/Darkroom → RC7 Engineering/Quant → V2.0.
- Études private cloud livrées sur `feat/mother-private-cloud-study` (WireGuard hub IONOS, Mother Storage Pi 5, migration Drive réversible, synchro hors ligne, restic, gateway). Aucun déploiement effectué.
