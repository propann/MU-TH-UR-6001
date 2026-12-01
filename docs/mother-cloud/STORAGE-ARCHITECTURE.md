# STORAGE — architecture de stockage du coffre (remplacement de Google Drive)

Date : 2026-12-01. Branche `feat/mother-cloud-coolify`. Aucune donnée personnelle déplacée à ce stade.

## Option A — Coffre sur le VPS IONOS (volume `mother-data`)

- Volume Docker persistant `mother-data` monté en `/var/lib/mother/vault`, synchronisé depuis le coffre Drive actuel **en lecture seule au début** (rclone/mount côté poste, push initial contrôlé).
- Accès : via le gateway authentifié (Mother Memory lit le montage local) + WireGuard pour les postes.
- Sauvegardes : restic chiffré (`mother-backups`) + snapshots VPS.
- **Avantages** : toujours disponible, backup intégré, un seul endroit à sécuriser.
- **Inconvénients** : dépendance Internet, confiance dans le VPS (chiffrement restic côté client mitigé), coût, latence.

## Option B — Coffre sur une machine domestique (ex. PC fixe 192.168.2.132 ou node-002) accessible par tunnel WireGuard

- Le coffre reste sur disque local (ZFS/NVMe) ; le VPS ne stocke que des **copies chiffrées restic** (backup secondaire).
- Accès distant : WireGuard (postes + smartphone) → montage rclone/FUSE ou API Mother sur le LAN privé.
- **Avantages** : souveraineté totale des données, pas de coût de stockage cloud, perfs LAN excellentes.
- **Inconvénients** : disponibilité liée à la machine domestique (UPS, panne), sauvegarde off-site à assurer.

## Recommandation (à valider)

**Hybride** : source de vérité = machine domestique (PC fixe .132) ; le VPS IONOS porte (1) le gateway d'accès, (2) un miroir chiffré restic du coffre (backup + copie de secours lisible hors ligne via copies locales). Ainsi Google Drive peut être retiré sans perte ni interruption : la synchro Drive passe en lecture seule, puis est désactivée après vérification des hash.

## Copies locales hors ligne (obligatoire)

Chaque poste (ThinkPad, PC fixe, node-002) conserve une copie locale complète du coffre (le ThinkPad l'a déjà : montage rclone + index local 706 fichiers). Fonctionnement hors ligne garanti ; resynchronisation au retour du réseau (rclone bisync en lecture seule sur Drive tant que Drive reste autorité).

## Intégrité

- SHA256 de référence du coffre (685→706 fichiers indexés ; manifeste taille+mtime) calculé avant toute migration ; re-vérifié après.
- restic vérifie l'intégrité à chaque backup (`restic check`).
