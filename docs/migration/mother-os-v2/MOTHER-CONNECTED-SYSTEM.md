# Mother OS V2 — Système connecté (orientation)

Mother devient un système personnel complet, installable et interconnecté. La création de nouveaux ateliers est suspendue temporairement pour consolider l'accès aux données, l'installation et la connexion des machines.

## Lots

| Lot | Mission | État |
|---|---|---|
| LOT 1 | **V08B Vault Connect** — monter un coffre Markdown existant en lecture seule (voir `VAULT-COMPATIBILITY.md`) | ✅ première version livrée (branche `feat/mother-v2-vault-connect`) |
| LOT 2 | **V06B Mother Connect** — découverte/enregistrement des machines, appairage par invitation, certificats mTLS, heartbeats, capacités, supervision Desktop ; étude WireGuard/Tailscale | à faire |
| LOT 3 | **V18 Mother Installer** — profils Workstation / Compute Node / Server / Edge / Gateway, install idempotente, plan/rollback, doctor/status (voir `MOTHER-INSTALLER.md`, `INSTALLATION-PROFILES.md`) | à faire |
| LOT 4 | **Gateway** — séparation UI / API / admin / transports internes / Internet, aucune exposition directe des ports internes (voir `NETWORK-ARCHITECTURE.md`, `DEPLOYMENT-ROLLBACK.md`) | à faire |

## Réutilisation actée

- V08B réutilise `DocumentStore` (anti-traversée/symlink, lecture seule sans écriture) et ajoute `VaultManager` (montages, index hors coffre).
- V06B réutilisera Mother Link Go (mTLS, registre, agents, appairage) + `src/link/*` (registre capacités, file de tâches V06).
- V18 réutilisera les scripts Linux/Windows et le packaging .deb existants.

## Garde-fous permanents

Inférence 100 % locale, Quant read-only/dry-run, aucun shell arbitraire distant, aucun script distant non vérifié, mTLS et permissions préservés, aucun déploiement VPS, aucun coffre personnel monté en écriture sans autorisation opérateur.

> **RC1 (2026-11-30)** : livré sur `integration/mother-os-v2` (tag `v2.0.0-rc.1`) — voir [MOTHER-V2-STATUS.md](MOTHER-V2-STATUS.md).

## Addendum 2026-12-01 — Mother Cloud

L'orientation « système connecté » évolue vers **Mother Cloud** : déploiement Coolify sur le VPS IONOS (`components/mother-cloud` + `deploy/coolify`, RC3), réseau privé WireGuard, puis stockage hybride et sortie de Google Drive (RC4). Voir `ETUDE-PROFONDE-MOTHER-PRIVATE-CLOUD.md` et la roadmap RC3→V2.0 dans ROADMAP-MOTHER-V2.md. Aucun déploiement IONOS avant validation opérateur ; services Coolify existants non modifiés.
