# ÉTUDE PROFONDE — MOTHER PRIVATE CLOUD

Date : 2026-12-01. Branche : `feat/mother-private-cloud-study` (depuis `integration/mother-os-v2-rc2`, `dfb89a8`).
Mode : **étude uniquement**. Aucun service actif, pare-feu, route réseau ou donnée n'a été modifié.

## 1. Point de départ (audit réel effectué le 2026-12-01)

| Élément | État constaté | Source |
|---|---|---|
| Coffre documentaire | `/home/azoth/GoogleDrive/SuperIA-Vault`, monté via **rclone FUSE** (`gdrive:SuperIA-Vault`), 819 fichiers / 428 notes / 35,6 Mo, monté **read-only** dans Mother (vault `vault-9047cc5cd151`, coffre par défaut) | audit vault-doctor + `/api/vaults` |
| Seconde remote | `gdrive:SuperIA-Inbox` montée FUSE sur `/home/azoth/GoogleDrive/SuperIA-Inbox` | `mount` |
| VPS IONOS | Prévu comme **relais/gateway uniquement** dans `NETWORK-ARCHITECTURE.md` ; aucun déploiement effectué, aucun accès SSH configuré localement (`~/.ssh/config` sans entrée IONOS) | `NETWORK-ARCHITECTURE.md`, V06B |
| Raspberry Pi 5 | Scripts d'install user-level existants (`install/pi/`), doc d'architecture `PI5_LOCAL_FIRST_ARCHITECTURE.md` (Pi = tour de contrôle, **aucun LLM local** dans le MVP), kit `.deb` arm64 produit | dépôt |
| WireGuard / Tailscale | **Ni l'un ni l'autre installé** sur le PC fixe (`which wg wg-quick tailscale` négatif, pas de `/etc/wireguard/`) | audit local |
| Syncthing | Non installé | audit local |
| Restic | **Binaire présent** (`/usr/bin/restic`), aucun dépôt initialisé localement | audit local |
| Pare-feu local | `mother-link-firewall.nft` : port 8767 limité à loopback + `192.168.2.128`; `mother-link.service` actif | audit local |
| mTLS Mother Link | Appairage réel qualifié en V06B (invitations, certificats, révocation, heartbeats) | rapports/V06B |
| Sauvegardes existantes | `~/mother-backups/`, `~/quant-backups/`, `~/sauvegardes/archives/` | audit local |
| Services actifs préservés | 3210/8765 (historique), 3220 (recette), 3230 (staging ThinkPad), Ollama 11434 — **untouchés** | `ss -tlnp` |

## 2. Vision

Mother OS V2 devient une **infrastructure privée personnelle** :

```
                    Internet (HTTPS 443 via gateway uniquement)
                                  │
                    ┌─ VPS IONOS ─┴─ hub WireGuard + relais gateway (jamais de services internes exposés)
                    │
   Réseau privé Mother (WireGuard, 10.66.0.0/24 proposé)
   ├── VPS IONOS        10.66.0.1   (hub, endpoint public)
   ├── PC fixe Pop!_OS  10.66.0.10  (workstation, dev)
   ├── ThinkPad         10.66.0.11  (workstation mobile)
   ├── Serveur Xeon     10.66.0.20  (compute, Ollama)
   ├── PC Windows RTX   10.66.0.21  (compute GPU)
   ├── Raspberry Pi 5   10.66.0.30  (storage server NVMe + tour de contrôle)
   └── Smartphone       10.66.0.40  (client via VPN, PWA gateway)
```

Principes directeurs (hérités de V06B/LOT 4 et maintenus) :

1. **Aucune API interne sur Internet** : Mother (3210/3220/3230), Ollama (11434), Quant, admin — jamais exposés directement. Seul le gateway (443) est public.
2. **Authentification applicative mTLS** (Mother Connect) **au-dessus** de WireGuard : le VPN transporte, mTLS authentifie et autorise.
3. **Inférence 100 % locale**, données personnelles jamais sorties du réseau privé.
4. **Un seul moteur de synchronisation** (pas de doublon rclone/Syncthing/Mother concurrents).
5. **Le VPN et la synchro ne sont pas des sauvegardes** : couche restic chiffrée séparée.
6. **Google Drive reste la référence** jusqu'à validation complète de la migration ; aucune suppression côté Drive.

## 3. Les 7 lots et leurs études associées

| Lot | Sujet | Livrable |
|---|---|---|
| 1 | Réseau WireGuard hub IONOS | `WIREGUARD-ARCHITECTURE.md` |
| 2 | Stockage documentaire sur Pi 5 NVMe | `MOTHER-STORAGE.md` |
| 3 | Migration réversible Google Drive → stockage Mother | `GOOGLE-DRIVE-EXIT-PLAN.md` |
| 4 | Mode hors ligne (Syncthing vs synchro native) | `OFFLINE-SYNC.md` |
| 5 | Sauvegardes restic (local + IONOS chiffré) | `BACKUP-AND-RESTORE.md` |
| 6 | Gateway d'accès distant (HTTPS interne, DNS privé, PWA) | `NETWORK-SECURITY.md` (section gateway) |
| 7 | Profils d'installation Private Gateway / Storage Server / Mobile Client | `INSTALLATION-PROFILES.md` (à étendre) + `MOTHER-INSTALLER.md` |

## 4. Synthèse des recommandations (développé dans chaque étude)

- **Réseau** : WireGuard autonome, hub sur le VPS IONOS, clés individuelles, révocation par liste, segmentation (stockage / compute / clients), pare-feu `wg0` strict. Tailscale en option de secours uniquement (dépendance control plane externe).
- **Stockage** : Pi 5 + NVMe comme serveur documentaire permanent (coffre Markdown natif, index SQLite local, Asset Store), API authentifiée mTLS, **jamais de partage direct des bases SQLite actives** entre machines (accès via API ou synchro de fichiers).
- **Migration Drive** : outil réversible, copie initiale + SHA256 + vérification liens/PJ, sauvegarde, qualification, bascule après validation opérateur. **Aucune suppression Google Drive.**
- **Hors ligne** : comparaison Syncthing vs synchro native Mother ; cache documentaire local sur le ThinkPad ; un seul moteur actif à la fois ; conflits gérés par versions.
- **Sauvegardes** : restic, dépôt local + dépôt distant chiffré sur IONOS, vérification d'intégrité, test de restauration régulier, protection contre les suppressions accidentelles (retention + `--dry-run` par défaut).
- **Gateway** : HTTPS interne derrière le VPN, DNS privé (ex. `*.mother.lan`), PWA pour le smartphone, aucun service d'admin public.
- **Installateur** : nouveaux profils `private-gateway`, `storage-server`, `mobile-client` dans le manifeste V18, réutilisant les kits existants.

## 5. Ordre de build proposé (après validation opérateur)

1. **LOT 1** WireGuard : d'abord en labo (2 VMs/conteneurs locaux), puis hub IONOS en recette. Aucun changement des pare-feu actifs avant validation.
2. **LOT 7** profils d'installation (étend le manifeste, réutilise V18).
3. **LOT 2** Mother Storage sur le Pi 5 (recette d'abord, coffre synthétique).
4. **LOT 5** restic (local d'abord, distant ensuite).
5. **LOT 4** synchro hors ligne (une seule, testée sur ThinkPad).
6. **LOT 3** migration Drive : outil + rehearsal sur copie, **bascule uniquement après validation opérateur explicite**.
7. **LOT 6** gateway public (dernier, quand le VPN est stable).

## 6. Garde-fous réaffirmés

Aucun démarrage de moteur de trading. Quant read-only. Inférence locale uniquement. Aucun secret dans Git. Aucune donnée personnelle transmise à un fournisseur externe. Aucun service actif modifié avant présentation et validation de ce plan.
