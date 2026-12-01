# MOTHER-CLOUD-ARCHITECTURE — Vue globale (RC3/RC4)

Date : 2026-12-01. Branche : `feat/mother-private-cloud-study`.

## 1. Vue d'ensemble

```
                          Internet
              ┌──────── 443 (TLS, proxy Coolify) + 51820/udp (WireGuard) ────────┐
              ▼                                                                 ▼
        VPS IONOS (hub)                                                    pare-feu IONOS
        ├── WireGuard hub (10.66.0.1)                                       22/80/443/51820 only
        ├── Coolify (tableau de bord + proxy)
        └── stack mother-cloud (container, bind 127.0.0.1 hôte)
              │  jamais de services internes exposés
              ▼
   Réseau privé Mother — WireGuard 10.66.0.0/24
   ├── PC fixe Pop!_OS   10.66.0.10   (workstation, dev, recette 3220)
   ├── ThinkPad          10.66.0.11   (workstation mobile, install 3230)
   ├── Serveur Xeon      10.66.0.20   (compute — Ollama 11434, wg0 uniquement)
   ├── PC Windows RTX    10.66.0.21   (compute GPU)
   ├── Raspberry Pi 5    10.66.0.30   (storage server NVMe — RC4)
   └── Smartphone        10.66.0.40   (PWA via gateway 443 uniquement)
```

## 2. Séparation des plans (invariant)

| Plan | Contenu | Exposition |
|---|---|---|
| **Internet** | proxy Coolify TLS (443), WireGuard (51820/udp) | seul point public |
| **VPN (WireGuard)** | transport chiffré entre machines | privé |
| **Applications** | Mother Cloud (Core/Desktop/Sonic), gateway PWA | via VPN ou via 443 proxy |
| **Administration** | console Coolify, SSH, doctor/status | VPN/SSH uniquement, jamais public |
| **Calcul** | Ollama (11434), jobs distribués V06, Quant read-only | wg0 uniquement, jamais exposé |

**Aucune exposition directe** d'Ollama, Quant, SQLite ou des API administratives.

## 3. Identités (un seul système)

- Identité machine = certificat mTLS Mother Connect (V06B) + identité WireGuard (paire de clés) + identité Coolify (clé SSH dédiée). **Un registre, pas deux** : le registre V06B (`registry.go`) reste l'autorité ; WireGuard n'ajoute qu'une couche transport.
- Appairage : invitation à usage unique (V06B) pour mTLS ; clé publique WireGuard remise hors bande.
- Révocation : retirer la clé wg du hub + révoquer le certificat mTLS + retirer la clé SSH Coolify.

## 4. Stockage hybride (RC4, résumé — détail dans STORAGE-AND-SYNC.md)

- **Documents légers** (notes, index, métadonnées) : répliqués sur le VPS via la stack cloud (volume `mother_cloud_data` + restic chiffré).
- **Volumineux** (photos, RAW, assets) : sur les machines domestiques (Pi 5 NVMe maître), adressés par sha256 (Asset Store V05B).
- **Une seule autorité d'écriture par espace documentaire** ; jamais de SQLite actif partagé par synchro de fichiers.

## 5. Correspondance RC

RC3 = cette architecture + Coolify + WireGuard + gateway. RC4 = stockage/synchro/sortie Drive. RC5 = calcul distribué réel (V06). Voir ROADMAP-MOTHER-V2.md (addendum 2026-12-01).
