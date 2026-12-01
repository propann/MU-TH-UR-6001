# OFFLINE-SYNC — Mode hors ligne et synchronisation documentaire (LOT 4)

Date : 2026-12-01. Étude comparative uniquement — **aucun moteur de synchro installé ou démarré**.

## 1. Contraintes

- **Un seul moteur de synchronisation actif à la fois** (règle absolue : pas de rclone + Syncthing + synchro native concurrents sur le même coffre).
- Cache documentaire local sur le ThinkPad (et les autres postes) pour travailler hors ligne.
- Gestion des modifications concurrentes, versions et conflits.
- Google Drive reste synchronisé par rclone **jusqu'à la bascule de migration validée** (LOT 3) — la synchro Drive et la synchro Mother ne doivent pas coexister sur le même coffre en écriture.

## 2. Options comparées

| Critère | Syncthing | Synchronisation native Mother (proposée) |
|---|---|---|
| Maturité | très mature, éprouvé, P2P, blocs | à construire sur nos contrats (AssetStore, versions) |
| Modèle | fichiers (block-level), dossiers déclaratifs | fichiers + métadonnées + index, piloté par Mother |
| Conflits | `.sync-conflict-*` automatiques | détection sha256 + versionnage Mother (V08), résolution dans l'UI |
| Hors ligne | natif (cache local complet du dossier) | cache local + file de réconciliation au retour en ligne |
| Sécurité | TLS + certificats d'appareil | mTLS Mother Connect (V06B) + chiffrement au repos optionnel |
| Dépendance externe | aucune (P2P local/LAN + relais publics optionnels) | aucune |
| Intégration Mother | aucune (outil générique) | native : index, recherche, backlinks, Asset Store, Vault Doctor |
| Coût / licence | gratuit (GPL) | notre code |
| Risque | moteur générique : ne connaît pas les wikilinks, peut propager un conflit mal résolu | effort de développement, à qualifier |

## 3. Recommandation

**Synchronisation native Mother comme moteur principal**, Syncthing en **secours documenté** (ex. synchro de répertoires non documentaires : photos brutes, téléchargements) — jamais les deux sur le même coffre.

Justification : le coffre est sémantique (wikilinks, frontmatter, backlinks, assets) ; une synchro native peut réindexer incrémentalement, détecter les conflits au niveau du document et rester cohérente avec Mother Memory/Graph/Library. Syncthing reste utile pour des répertoires purement binaires.

## 4. Mécanisme proposé (synchro native)

```
Poste client (ThinkPad)                    Pi 5 (storage)
├── cache local du coffre (lecture)  ◄──►  coffre maître (SSD)
├── file de synchro (JSONL, sha256)        index SQLite (un écrivain : Pi)
└── au retour en ligne : push des changements locaux, pull des distants,
     détection de conflit (sha256 divergent) → version conservée + alerte UI
```

- **Jamais d'écrasement silencieux** : conflit = les deux versions sont conservées (versionnage V08), l'opérateur choisit.
- **Hors ligne complet** : lecture/écriture locale ; à la reconnexion, réconciliation en trois temps (inventaire local, inventaire distant, merge au niveau fichier avec détection de conflit).
- **Taille** : cache complet faisable (35,6 Mo de documents ; photos exclues du cache par défaut, accessibles à la demande).

## 5. Garde-fous

Un seul moteur actif (verrou de config, ex. `sync.lock`). Pas de synchro concurrente avec rclone sur le même arbre. Tests sur coffre synthétique. Aucun test sur le coffre réel en écriture avant validation opérateur.
