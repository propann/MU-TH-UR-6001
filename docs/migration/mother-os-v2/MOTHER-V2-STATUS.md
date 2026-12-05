# MOTHER-V2-STATUS — état réel au 2026-11-30 (RC1)

Branche d'intégration : `integration/mother-os-v2` (SHA `bcb29f13538531fd332782ea48b0706b013fb4d7`).
Tag : `v2.0.0-rc.1`. **Ce n'est pas une version stable.** Aucun merge main/develop. Aucun déploiement automatique.

## Qualification (preuves)

| Contrôle | Résultat |
|---|---|
| Suite Super IA (`node --test tests/*.test.mjs`) | **353/353 PASS** |
| Build TypeScript (`tsc`) | OK |
| Build Desktop (Vite/React) | OK |
| Go : `go vet`, `go test -count=1`, cross-build linux/windows/amd64 + linux/arm64 | OK |
| Smokes Chromium (browser, memory, vault) + recette live Memory/Watch | **ALL PASS** |
| `git diff --check` | OK |
| Manifeste release signé (ed25519, clé épinglée `release.pub`) | signature VALIDE, sha256 amd64/arm64 conformes |
| Artefacts | `mother-os_2.0.0-local_amd64.deb`, `..._arm64.deb`, `..._windows-amd64.zip` (gitignored, non versionnés) |
| Audit secrets Git (916 fichiers tracés) | aucun secret réel ; 3 canaries de test synthétiques ; `distributions/` ignoré |
| Instances | 3220 recette + 3230 installé : `/healthz` OK, `/desktop` 200, écriture coffre RO → **403** |
| Coffre réel | `/home/azoth/GoogleDrive/SuperIA-Vault` monté **lecture seule**, 685 fichiers indexés, sha256 identiques sur 819 fichiers avant/après |

## État des modules (`/api/modules`, 3230)

| Module | État |
|---|---|
| chat (local Ollama), mother-memory, mother-watch, vault-connect, mother-connect, mother-link, desktop | **active** |
| quant (read-only, dry-run) | actif avec protections — aucun trading réel |
| sonic | actif (Sonic Native V4 convergé) |
| asset-store, photo-lab, darkroom, creative-lab | **planned** (V14-V17, non simulés) |
| gateway | planned (LOT 4) |

## Installation physique

- ThinkPad Pop!_OS : staging validé sur **3230** (`/tmp/mother-thinkpad-stage`, identité `thinkpad` persistante, fonctionne hors dépôt Git). Installation systemd réelle en attente des commandes sudo opérateur (`THINKPAD-INSTALL-COMMANDS.sh`).
- Services historiques 3210/8765 **inchangés**. Recette 3220 active.
- Autres machines (Xeon, Windows, Raspberry Pi) : kits préparés, **non déployés**.

## Commandes d'installation (extraits réels)

- Vérification : `sha256sum` + `verifyRelease` (clé `release.pub` épinglée) puis `sudo dpkg -i mother-os_2.0.0-local_amd64.deb` — voir `THINKPAD-INSTALL-COMMANDS.sh` et `MACHINE-SETUP-GUIDE.md`.
- Lancement recette : `SUPERIA_HOME=... node dist/index.js web serve --port 3220 --host 127.0.0.1` → http://127.0.0.1:3220/desktop

## Anomalies connues

- Parcours rclone FUSE lents (scan ~25 min, recherche ~2 min) — cache VFS accélère ensuite.
- Callouts Obsidian (`> [!warning]`) rendus comme citation simple dans l'aperçu Mother.
- États lus/favoris RSS Dashboard réappliqués au premier refresh réel des flux (non lancé, attente réseau).
