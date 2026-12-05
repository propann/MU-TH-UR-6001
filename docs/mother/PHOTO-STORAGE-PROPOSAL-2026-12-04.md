# Proposition stockage photographique local — Alpha (2026-12-04)

Lecture seule effectuée ; aucune donnée déplacée ; aucun disque choisi définitivement.

## Inventaire mesuré

| Disque | Type | Capacité | Monté sur | Espace dispo |
|---|---|---|---|---|
| sda KIOXIA-EXCERIA SATA SSD | SSD | 894 Go | `/` (ext4, 871 Go) | **694 Go** |
| sdb TOSHIBA DT01ABA100V | HDD | 932 Go | `/media/azoth/01DB…` (ntfs3) | 414 Go |
| sdc–sdf lecteurs USB | — | — | — | — |

SMART : **non lisible** (périphériques `root:disk 660`, sudo protégé par mot de passe) — à relever
avec les permissions opérateur.

## Proposition (à valider)

- **Stockage primaire** : SSD KIOXIA (sda, 694 Go dispo) — originaux + dérivés sur `/` via le
  stockage isolé Mother (Asset Store local-ssd), jamais sur IONOS ni Google Drive.
- **Sauvegarde indépendante** : HDD Toshiba (sdb, 414 Go dispo) — copie chiffrée hors ligne des
  originaux (SHA256 vérifiés), débranchée entre les sessions.
- **Règle** : aucun transfert vers Google Drive ; originaux immuables (sha256) ; corbeille et
  versions conservées côté Mother.
