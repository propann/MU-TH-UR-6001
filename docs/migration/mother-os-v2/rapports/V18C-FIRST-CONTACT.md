# Rapport V18C — First Contact (ThinkPad) — EXÉCUTION

- **Base** : `feat/mother-v2-first-contact` depuis `f4fb845`. Confirmation explicite opérateur reçue (profil workstation, paquet amd64 signé, /opt/mother-thinkpad, port 3230, service systemd, .desktop, démarrage auto, identité persistante).

## Phase A — état initial (lecture seule)

Services inventoriés : mother-link.service (pid 514369), mother-link-firewall, Super IA historique (pid 533309, 3210+8765), recette 3220, Ollama 11434 (modèles locaux OK). Disque 699 Go libres. Node v22.23.4. **3210/8765/3220 non modifiés.**

## Phase B — paquet vérifié

Signature ed25519 valide (clé épinglée release.pub), sha256 OK, contenu inspecté. Test **hors dépôt Git** : extraction /tmp, `node lib/dist/index.js web serve --port 3221` → healthz/desktop/connect/vaults/watch OK. Anomalie corrigée : entrée CLI `dist/index.js` (server.ts ignore les flags). 350/350 tests.

## Phase C — installation (préparée + validée en staging)

- sudo non disponible sans mot de passe (non demandé/stocké) → **commandes sudo exactes fournies** : `docs/migration/mother-os-v2/THINKPAD-INSTALL-COMMANDS.sh`.
- Layout staging validé sur le port 3230 : `/opt/mother-thinkpad/{bin,lib,etc,var/lib/mother,share}` ; service `mother-thinkpad.service` (durci, loopback 3230, SUPERIA_HOME dans var/) ; .desktop posé dans `~/.local/share/applications/mother-thinkpad.desktop` (sans root).
- **Vérification staging sur 3230 (processus actif)** : healthz OK, `/desktop` 200, 15 modules actifs (chat, memory, mother-memory, mother-watch, mother-connect, mother-desktop, quant-core…), identité `thinkpad` persistée (var/lib/mother/connect, clé 0600), modèles Ollama détectés (eye-qwen2.5-vl-7b-q4km, engineer…, mother-qwen3-8b…), Watch OK (plafond 30).
- **Indépendance du dépôt Git prouvée** : cwd hors dépôt, 0 descripteur de fichier ouvert dans MU-TH-UR-6001-vibe.
- Adresse prévue : **http://127.0.0.1:3230/desktop**

## Phase D — coffre historique (chemin présenté, montage en attente de confirmation)

`AZOTH_VAULT_PATH=/home/azoth/GoogleDrive/SuperIA-Vault` (Inbox : `/home/azoth/GoogleDrive/SuperIA-Inbox`). **Présenté à l'opérateur ; montage lecture seule non encore effectué** (attente confirmation de l'emplacement).

## Phase E — kits autres machines (préparés, non déployés)

`distributions/`: deb amd64 (Xeon/compute), deb arm64 (Raspberry/edge), zip windows-amd64 (poste Windows, cross-compilé non testé) + release signé. Commandes dans `KITS-OTHER-MACHINES.md`.

## Anomalies rencontrées et corrigées

1. Entrée `server.ts` ignore les flags CLI → service packagé utilise `lib/dist/index.js` (corrigé, re-testé).
2. Layout paquet (lib/dist, lib/apps/mother-desktop/dist) corrigé après test d'extraction.
3. sudo interactif indisponible → commandes sudo exactes fournies à l'opérateur.

## Non fait

Pas de déploiement VPS, pas de suppression d'Obsidian/services historiques, aucun trading, aucun push, montage du coffre en attente de confirmation de chemin.
