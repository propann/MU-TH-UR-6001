# ÉTUDE PROFONDE — MOTHER CLOUD (RC3)

Date : 2026-12-01. Branche : `feat/mother-private-cloud-study`.
Décision opérateur : Mother Cloud rejoint officiellement Mother OS V2 (remplacement progressif de Google Drive par une infrastructure privée, accessible depuis Internet, connectée à toutes les machines).

## 1. Audit des composants existants (LOT CLOUD-01)

| Composant | État réel | Réutilisation |
|---|---|---|
| **Mother Core** (`components/super-ia`) | monolithe modulaire V05, routes HTTP/SSE, registre de modules, 365 tests | **réutilisé tel quel** dans l'image `mother-cloud` (artefacts `dist` embarqués) |
| **Mother Connect / identités / certificats** | V06B qualifié : appairage par invitation à usage unique, mTLS, révocation, heartbeats, registre machines | **réutilisé** — aucun second système d'identité développé |
| **Mother Link** (`components/mother-link`, Go) | agent linux/windows, `pairing.go`, `registry.go`, `inventory.go`, `telemetry.go`, binaire embarqué dans les .deb | réutilisé pour les nœuds ; pas de réécriture |
| **Stockage documentaire** | Mother Memory V08 + Vault Connect V08B (coffres montables read-only, index, vault `vault-9047cc5cd151` réel) | base de Mother Storage (RC4) |
| **Contrats Asset Store** | V05B (`ASSET-STORE-CONTRACTS.md`) : sha256, dérivés, provenance, permissions | base du stockage hybride (RC4) |
| **Docker Compose existant** | uniquement `components/freqtrade/docker-compose.coolify.yml` (Quant) + Az-N8N `compose.yaml` | **pattern Coolify repris** (volumes nommés, bind 127.0.0.1, secrets `:?requis`, pas de réseau custom) |
| **Engineering Studio** | V13 en PLAN (`MISSIONS-VIBE.md`) | RC7, hors périmètre RC3 |
| **Infrastructure IONOS / Coolify connue** | instance Coolify auto-hébergée connue (procédure `components/Az-N8N/docs/COOLIFY.md` : clé SSH dédiée, serveur ajouté manuellement, pare-feu 22/80/443) | même procédure, nouveau serveur/ressource |
| **WireGuard/Tailscale/Syncthing** | non installés localement | à déployer (LOT CLOUD-03) |
| **restic** | binaire présent, aucun dépôt | LOT 5 étude (BACKUP-AND-RESTORE.md) |
| **Docker local** | Docker 29.1.3 + Compose 2.40.3 disponibles sur le PC fixe | **stack de test réelle exécutée** (voir §4) |

## 2. Ce qui a été construit (LOT CLOUD-02, build contrôlé local)

- `components/mother-cloud/Dockerfile` — image `mother-cloud:local` (node:22-bookworm-slim, user `node`, healthcheck `/healthz`, 82 Mo de contenu) embarquant uniquement les artefacts compilés de Core/Desktop/Sonic, layout identique au `.deb`.
- `deploy/coolify/docker-compose.yml` — stack Coolify : bind `127.0.0.1` hôte, volume `mother_cloud_data`, healthcheck, limites CPU/mémoire, logs bornés, secrets via env `:?requis`.
- `deploy/coolify/.env.example` — sans secrets.
- `deploy/coolify/README.md` — procédure Coolify (dépôt privé → deploy key) + commandes de test local.
- `.dockerignore` (racine) — contexte de build restreint.
- **Deux opt-ins serveur** (code + tests, `MOTHER_ALLOWED_HOSTS`, `MOTHER_ALLOW_NON_LOOPBACK=1`) nécessaires et suffisants pour tourner derrière un proxy TLS sans affaiblir les défauts loopback.

## 3. Qualification locale réelle (LOT CLOUD-06, exécutée le 2026-12-01)

Stack lancée en local (port 3280, données synthétiques, volume dédié) :

| Test | Résultat |
|---|---|
| `docker compose up --build` | PASS (image 82 Mo) |
| healthcheck conteneur | PASS (`healthy`) |
| `/healthz` (Host interne) | PASS `{"ok":true,"localOnly":true}` |
| `/desktop`, `/sonic` avec `Host: cloud.test.local` déclaré | PASS 200/200 |
| `Host: evil.example` non déclaré | PASS 421 (anti DNS-rebinding) |
| Port publié | PASS `127.0.0.1:3280` uniquement |
| Persistance après `down`/`up` (volume) | PASS (marqueur conservé, desktop 200) |
| Arrêt `down --volumes` | PASS (nettoyage test) |

Non testé (hors périmètre, aucun IONOS touché) : déploiement Coolify réel, TLS public, WireGuard sur le VPS.

## 4. Livrables d'étude

- `MOTHER-CLOUD-ARCHITECTURE.md` — architecture globale RC3/RC4.
- `COOLIFY-DEPLOYMENT.md` — déploiement Coolify détaillé + sécurité.
- `WIREGUARD-NETWORK.md` — réseau privé hub IONOS (LOT CLOUD-03).
- `STORAGE-AND-SYNC.md` — stockage hybride + synchro (LOT CLOUD-04).
- `GOOGLE-DRIVE-EXIT-PLAN.md` — migration réversible (LOT CLOUD-05).
- Détail complémentaire : `WIREGUARD-ARCHITECTURE.md`, `MOTHER-STORAGE.md`, `OFFLINE-SYNC.md`, `BACKUP-AND-RESTORE.md`, `NETWORK-SECURITY.md`.

## 5. Garde-fous

Aucun déploiement IONOS effectué. Services Coolify existants non modifiés. Aucun port interne exposé. mTLS conservé. Inférence 100 % locale. Google Drive reste la source officielle jusqu'à validation de la bascule. Aucun secret dans Git (`.dockerignore`, `.env.example` sans valeurs).
