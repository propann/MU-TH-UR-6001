# Installation ThinkPad — plan final (V18C, Phase C)

**Statut : PRÉSENTÉ À L'OPÉRATEUR — EN ATTENTE DE CONFIRMATION EXPLICITE avant toute application.**

## Phase A — État initial vérifié (lecture seule)

- Services actifs : `mother-link.service` (pid 514369), `mother-link-firewall.service`, instance historique Super IA (pid 533309, ports 127.0.0.1:3210 + 0.0.0.0:8765), recette V2 (port 3220), Ollama (127.0.0.1:11434, modèles locaux présents).
- Chemins Vault/Inbox historiques identifiés (env du pid 533309, non modifiés).
- Disque : 699 Go libres. Node v22.23.4 (compatible `nodejs >= 22.18`).
- **Aucun de ces services/ports ne sera modifié.**

## Phase B — Paquet vérifié

- Signature ed25519 valide avec la clé publique épinglée (`distributions/release.pub`) ; sha256 des 2 .deb conformes au release manifest.
- `.deb` inspecté : 5 profils sous `/opt/mother/<profil>/` (binaire mother-link, Core `lib/dist` + `lib/server.ts`, Desktop `lib/apps/mother-desktop/dist`, CLI, services, manifeste, doc).
- **Test hors dépôt Git réussi** : paquet extrait dans /tmp, `node lib/dist/index.js web serve --port 3221` → `/healthz` OK, `/desktop` 200, identité créée, vaults/watch OK. (Anomalie corrigée : l'entrée `server.ts` ignore les flags CLI → le service utilise `lib/dist/index.js`.)

## Plan d'application (après confirmation)

1. `sudo dpkg -i components/super-ia/distributions/mother-os_2.0.0-local_amd64.deb`
2. Instance dédiée : `/opt/mother-thinkpad/` — binaires `/opt/mother-thinkpad/bin`, config `/opt/mother-thinkpad/etc`, **données `/opt/mother-thinkpad/var`** (séparées, jamais effacées).
3. Ports libres dédiés (3210/8765/3220/11434 exclus) : **3230** (web loopback) — vérifiés libres avant pose.
4. Service systemd `mother-thinkpad.service` (unité durcie, `NoNewPrivileges`, `PrivateTmp`, `UMask=0077`), démarré sur 3230.
5. Raccourci menu applications (`mother-thinkpad.desktop`).
6. Identité persistante initialisée dans `/opt/mother-thinkpad/var/lib/mother/connect` (clé 0600).
7. Démarrage + vérifications : journaux, `/healthz`, **Mother Desktop : http://127.0.0.1:3230/desktop**.
8. Aucun mot de passe administrateur demandé ni stocké (sudo ponctuel uniquement).

## Retour arrière

`mother-installer.mjs uninstall --target /opt/mother-thinkpad` (conserve `var/`) ou `rollback` ; suppression du service et du .desktop ; **aucun impact** sur 3210/8765/3220.

## Phase D — RÉALISÉE (MOTHER LIVE MEMORY, 2026-11-30)

- Coffre validé par l'opérateur : `/home/azoth/GoogleDrive/SuperIA-Vault` (voir `VAULT-AUDIT.md`).
- Monté en **lecture seule** sur le staging 3230 (`POST /api/vaults/mount`, id `vault-9047cc5cd151`) et défini par défaut (`POST /api/vaults/default`).
- Index : **685 fichiers** (scan 200) ; liens, backlinks, frontmatter, images (PNG 200), PDF (200), recherche plein texte vérifiés sur données réelles.
- Veille : **100 flux RSS importés** depuis `.rss-dashboard-data/data.json` (15 catégories), originaux non modifiés.
- Intégrité : sha256 identiques sur 819 fichiers avant/après — **aucune modification du coffre**.
- Instance 3230 opérationnelle en staging : `/healthz` OK, `/desktop` 200 (http://127.0.0.1:3230/desktop), identité `thinkpad` persistante.
- La recette 3220 porte le même montage. Services historiques 3210/8765 inchangés.

## Phase E

Détection modèles Ollama (11434), chat local, Watch, Connect + invitation pour le premier nœud distant. **Aucun trading réel.**
