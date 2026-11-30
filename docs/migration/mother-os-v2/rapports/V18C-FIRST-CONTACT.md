# Rapport V18C — First Contact (ThinkPad)

- **Base** : `feat/mother-v2-first-contact` depuis `f4fb845`.

## Phase A — Sauvegarde et état initial (lecture seule, rien modifié)

Services Mother existants inventoriés (`mother-link.service` pid 514369, `mother-link-firewall.service`, Super IA historique pid 533309 sur 3210/8765, recette 3220, Ollama 11434). Ports vérifiés. Chemins Vault/Inbox historiques identifiés via l'environnement du service (valeurs non divulguées). Ollama : modèles locaux présents. Disque : 699 Go libres. Retour arrière documenté. **Instances 3210/8765/3220 non touchées.**

## Phase B — Vérification du paquet (OK)

- Signature ed25519 valide avec clé publique épinglée ; sha256 des .deb conformes.
- Contenu inspecté (5 profils, Core/Desktop/CLI/services/docs présents).
- Dépendance runtime : node v22.23.4 ≥ 22.18 requis.
- **Test hors dépôt Git réussi** : paquet extrait en /tmp, `node lib/dist/index.js web serve --port 3221` → healthz OK, `/desktop` 200, identité générée, vaults/watch/connect OK.
- **Anomalie rencontrée et corrigée** : l'entrée racine `server.ts` ignore les flags CLI (EADDRINUSE 3210) → le service packagé utilise désormais `lib/dist/index.js web serve`. Layout corrigé (`lib/dist`, `lib/apps/mother-desktop/dist`) et re-testé. 350/350 tests verts après correction.

## Phase C — Installation physique

**Non exécutée** : le plan final est présenté dans `THINKPAD-INSTALLATION.md` et requiert la **confirmation explicite de l'opérateur** avant application (cible `/opt/mother-thinkpad`, port 3230, service `mother-thinkpad.service`, .desktop, identité persistante). Aucun mot de passe administrateur demandé/stocké.

## Phases D/E — préparation

D : montage lecture seule du coffre historique après confirmation de son emplacement par l'opérateur (aucun original modifié). E : détection modèles Ollama, chat local, Watch, Connect, invitation premier nœud. Aucun trading.

## Phase F — Qualification

350/350 tests (suite intacte), recette Chromium OK, `git diff --check` OK. Checklist post-install + test après redémarrage physique préparés (`POST-INSTALL-CHECKLIST.md`).

## Non fait

Aucune installation physique sans confirmation, aucun déploiement VPS, Obsidian et services historiques non supprimés, aucun push.
