# BACKUP-AND-RESTORE — Sauvegardes restic (LOT 5)

Date : 2026-12-01. Étude uniquement — **aucun dépôt restic initialisé, aucune sauvegarde modifiée**.

Audit : binaire `restic` présent (`/usr/bin/restic`), aucun dépôt local configuré à ce jour. Dossiers de sauvegardes historiques existants : `~/mother-backups/`, `~/quant-backups/`, `~/sauvegardes/archives/`.

## 1. Rappel fondamental

**Le VPN (WireGuard) et la synchronisation ne sont pas des sauvegardes.** Une sauvegarde = copie chiffrée, versionnée, **hors du support et hors de la synchro**, avec test de restauration.

## 2. Architecture proposée

```
Chaque machine Mother
   │ restic backup (chiffré, dédupliqué, versionné)
   ├──► Dépôt LOCAL (ex. disque USB / second SSD sur le PC fixe, ou NAS local)
   └──► Dépôt DISTANT CHIFFRÉ sur le VPS IONOS (restic serve via SFTP/SSH, ou repo S3 compatible IONOS)
Pi 5 (storage) = coffre maître + réception des sauvegardes des autres postes (rôle serveur restic)
```

- restic chiffre côté client (AES-256) : le VPS ne voit que des blocs chiffrés. La clé de chiffrement (repo password) est dans le gestionnaire de secrets local, **jamais dans Git**.
- Rétention (politique `restic forget --keep-*`) : 7 quotidiens, 4 hebdo, 6 mensuels, 3 annuels par machine.

## 3. Ce qui est sauvegardé

| Périmètre | Contenu | Fréquence |
|---|---|---|
| Coffre maître (Pi 5) | `/srv/mother/vault` + index SQLite (dump cohérent WAL) | quotidien + avant chaque migration |
| États Mother (chaque poste) | `SUPERIA_HOME` (identité connect, vaults.json, watch.sqlite, control.sqlite, runs) | quotidien |
| Configs | unités systemd, `.desktop`, manifestes d'installation | à chaque changement |
| Quant | `~/quant-backups/` (déjà existants, read-only) | selon rythme Quant |
| **Exclu** | caches, node_modules, artefacts de build, `.git` volumineux | — |

## 4. Intégrité et restauration

- `restic check` (intégrité des métadonnées) hebdo ; `restic check --read-data` mensuel (lecture complète des blocs).
- **Test de restauration mensuel** sur un répertoire temporaire : restaurer un snapshot, vérifier sha256 d'un échantillon de fichiers, le documenter.
- Protection contre les suppressions accidentelles : restic ne supprime rien physiquement avant `forget --prune` ; politique de rétention longue + dépôt distant immuable (option `--immutable` côté hébergeur si disponible).
- Procédure de restauration documentée par scénario (fichier perdu, coffre corrompu, machine perdue, Pi 5 mort → nouveau Pi + restore).

## 5. Déploiement par étapes (après validation)

1. Dépôt local sur le PC fixe, snapshots manuels des états Mother, premier `check`.
2. Dépôt distant chiffré sur IONOS (clé SSH dédiée, `restic serve`), test de restauration distant.
3. Automatisation systemd timer par machine (profil installateur LOT 7).
4. Intégration supervision Mother Desktop (dernier backup, prochaine échéance, état check) — sans télémétrie externe.

## 6. Garde-fous

Aucun mot de passe de repo dans Git ni dans les scripts versionnés (variable d'environnement / fichier 0600 hors dépôt). Aucun test de restauration sur des données réelles sans copie préalable. Quant read-only.
