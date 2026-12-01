# STORAGE-AND-SYNC — Stockage hybride et synchronisation (LOT CLOUD-04 / RC4)

Date : 2026-12-01. Étude uniquement — aucune donnée déplacée.
Détail complémentaire : `MOTHER-STORAGE.md`, `OFFLINE-SYNC.md`, `BACKUP-AND-RESTORE.md`.

## 1. Architecture hybride

```
VPS IONOS (cloud)                              Machines domestiques
├── volume mother_cloud_data (léger)           ├── Pi 5 NVMe : coffre maître (volumineux)
├── index SQLite (léger, un écrivain)          │    documents, assets sha256 (Asset Store V05B)
├── restic chiffré (snapshots)                 ├── ThinkPad : cache hors ligne
└── réplication documents légers ◄──────────► └── autres postes : cache hors ligne
        (synchro native Mother, LOT 4 étude)
```

- **Documents légers répliqués sur le VPS** : notes Markdown, index, métadonnées, veille — via la stack cloud + synchro native.
- **Stockage volumineux sur les machines domestiques** : photos, RAW, vidéos, archives — Pi 5 NVMe maître, adressés par SHA256, jamais dans Git.
- **Index local** sur chaque poste (SQLite embarqué, poste = lecteur ; jamais de base SQLite active partagée par synchro de fichiers).
- **Accès par API authentifiée** mTLS (Mother Connect V06B) — jamais d'accès fichier direct distant sur les espaces d'autrui.
- **Cache hors ligne** sur chaque poste (documents légers complets ; volumineux à la demande).
- **Versions + détection de conflits** : écritures atomiques, historique récupérable (V08), conflit = deux versions conservées + alerte, jamais d'écrasement silencieux.
- **Sauvegardes chiffrées** restic (local + distant IONOS) — le VPN et la synchro ne sont pas des sauvegardes.

## 2. Autorité d'écriture (règle absolue)

**Une seule autorité d'écriture par espace documentaire** :

| Espace | Autorité d'écriture |
|---|---|
| Coffre notes (léger) | VPS cloud (volume `mother_cloud_data`) en RC4 ; postes en lecture seule + file de synchro |
| Assets volumineux | Pi 5 (storage server) uniquement |
| États machine (identité, config) | la machine elle-même |
| Quant | read-only, inchangé |

## 3. Synchronisation (un seul moteur)

- **Moteur principal** : synchro native Mother (sémantique : wikilinks, frontmatter, backlinks, réindexation incrémentale).
- **Syncthing** : secours documenté pour répertoires binaires purs (jamais sur le même coffre que le moteur natif — verrou `sync.lock`).
- rclone/Google Drive reste actif **uniquement** comme source de référence jusqu'à la bascule validée (GOOGLE-DRIVE-EXIT-PLAN.md) ; pas de synchro concurrente en écriture.

## 4. Garde-fous

Pas de partage de fichiers SQLite actifs par synchro. Aucune donnée personnelle hors du réseau privé. Google Drive source officielle jusqu'à validation. Tests sur données synthétiques uniquement avant validation opérateur.
