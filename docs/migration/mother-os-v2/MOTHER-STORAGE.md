# MOTHER-STORAGE — Serveur documentaire permanent sur Raspberry Pi 5 NVMe (LOT 2)

Date : 2026-12-01. Étude uniquement — aucune donnée déplacée, aucun service modifié.

## 1. Rôle du Pi 5

Le Pi 5 + NVMe devient le **serveur documentaire permanent** du réseau privé Mother :

```
Raspberry Pi 5 + NVMe (10.66.0.30, wg0)
├── Coffre Markdown natif (SSD, ex. /srv/mother/vault)
├── Mother Memory (explorateur, recherche, index)
├── Index SQLite local (WAL, un seul écrivain : le Pi)
├── Asset Store (originaux immuables, sha256, dérivés)
├── API authentifiée mTLS (Mother Connect, V06B)
├── Gestion des versions (historique récupérable, pas d'écrasement silencieux)
└── restic (réception des sauvegardes chiffrées des autres machines — LOT 5)
```

Cohérent avec `PI5_LOCAL_FIRST_ARCHITECTURE.md` : le Pi reste la **tour de contrôle** (Git, tâches, sauvegardes) — aucun LLM local permanent requis pour ce rôle stockage.

## 2. Principes de stockage

1. **Coffre Markdown natif** : arborescence de fichiers `.md` + pièces jointes, identique en structure au coffre actuel (compatibilité `VAULT-COMPATIBILITY.md`) pour rendre la migration Drive triviale.
2. **Index SQLite local** : un seul processus écrit (le Pi). **Jamais de partage direct d'une base SQLite active entre machines** (risque de corruption WAL) — les autres machines passent par l'API ou reçoivent une copie via synchro de fichiers (LOT 4).
3. **Asset Store (V05B)** : originaux immuables adressés par SHA256, métadonnées séparées, dérivés régénérables, miniatures hors du coffre.
4. **API authentifiée** : mTLS Mother Connect (certificats individuels, révocation V06B) + permissions distinctes lecture / importation / transformation / exportation (contrats V05B).
5. **Versions et conflits** : écritures atomiques, historique récupérable, détection de conflit (comme Mother Memory V08), aucun écrasement silencieux.
6. **Disponibilité** : le Pi est le nœud permanent ; les postes clients gardent un cache local (LOT 4) et restent utilisables hors ligne.

## 3. Contrat d'API (esquisse, à figer en build)

| Ressource | Méthode | Permission | Notes |
|---|---|---|---|
| `/api/storage/health` | GET | tout peer appairé | état disque, index, latence |
| `/api/storage/tree` | GET | lecture | arborescence, pagination |
| `/api/storage/file?path=` | GET | lecture | contenu + métadonnées, protection traversée de chemin |
| `/api/storage/file` | PUT | importation | écriture atomique, sha256, versionnage |
| `/api/storage/search?q=` | GET | lecture | index local (lexical + futur vectoriel local) |
| `/api/storage/versions?path=` | GET | lecture | historique |
| `/api/storage/restore` | POST | importation | restauration d'une version (confirmée) |
| `/api/storage/assets` | GET/POST | lecture / transformation | Asset Store V05B |

Toutes les routes : mTLS requis, `Host` loopback/VPN, SSRF interdit, tailles limitées, journaux d'accès. Aucune route admin sur Internet.

## 4. Dimensionnement (données réelles actuelles)

- Coffre actuel : **819 fichiers, 428 notes, 35,6 Mo** (audit vault-doctor 2026-11-30). Marge photo (futur Photo Lab V15) : prévoir plusieurs dizaines de Go sur le NVMe.
- SQLite : index lexical complet en quelques secondes à cette taille ; WAL + sauvegardes quotidiennes restic.

## 5. Déploiement par étapes (après validation)

1. Profil `storage-server` dans l'installateur V18 (LOT 7) : paquet arm64 existant + config stockage + service systemd user/root durci.
2. Installation sur le Pi 5, coffre **synthétique** d'abord, recette complète (écriture, version, conflit, restauration, recherche).
3. Migration Drive (LOT 3) : copie initiale vers le Pi, vérification SHA256, qualification, bascule après validation.
4. Ouverture aux autres machines via wg0 + mTLS, une par une.

## 6. Garde-fous

Aucune donnée personnelle copiée pendant l'étude. Google Drive reste la référence jusqu'à validation. Aucun partage de base SQLite active. Inférence locale. Aucun port exposé hors wg0.
