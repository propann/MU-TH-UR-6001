# IONOS — inventaire infrastructure (audit depuis le ThinkPad, 2026-12-01)

**Règle absolue : aucun secret affiché ni publié.** Les identifiants restent dans `~/Bureau/` (local) et les secrets Coolify.

## VPS identifiés (fichier local `~/Bureau/VPS`)

| Serveur | IP | Fournisseur | Rôle | Accès depuis ThinkPad |
|---|---|---|---|---|
| **IONOS Coolify** | **87.106.53.52** | IONOS (team mada) | Coolify + apps azoth.cloud | HTTP :8000 OK ; **SSH clé refusée** ; domaine proxy 503 |
| OVH "astral" | 51.38.231.243 | OVH (vps-60c119fd.vps.ovh.net) | autre serveur (ex. mineraft) | SSH 22 filtré ; 80/443 nginx |
| Infomaniak | 91.214.191.41 | Infomaniak | serveur freqtrade | non testé ici |
| LAN | 192.168.2.34 / .105 / .116 | — | Raspberry Pi 5 / 3B+ / CM4 photo | ssh ok (pi5) |

## VPS IONOS Coolify — état constaté (2026-12-01)

- **DNS** : `azoth.cloud`, `www.azoth.cloud`, `api.azoth.cloud`, `n8n.azoth.cloud`, `pedago.azoth.cloud` → 87.106.53.52.
- **Coolify core** : `http://87.106.53.52:8000/` → 302 `/login` (UI 200), `/api/health` → `OK`, `/api/v1/version` → `Unauthenticated.` → **Coolify est UP** sur le port 8000.
- **Proxy Traefik (80/443)** : up, mais `azoth.cloud`, `n8n.azoth.cloud`, `pedago.azoth.cloud` → **HTTP 503 « no available server »** → **les applications derrière le proxy sont actuellement arrêtées/indisponibles** (seve-gateway, n8n x2). Le core Coolify répond, pas les apps.
- **SSH (22)** : port ouvert, mais clés `id_ed25519`/`id_rsa` refusées pour debian/root/azoth/admin (publickey) ; le mot de passe du fichier local est celui de la **console web IONOS**, pas de SSH → **accès SSH non disponible depuis le ThinkPad à ce jour**.
- **API Coolify** : `Unauthenticated` sur `/api/v1/servers|applications` → **aucun jeton API trouvé localement** (fiche SEVE contient URLs et noms de variables, pas de token).

## Applications existantes (fiche `FICHE DE CONFIGURATION COOLIFY - PROJET SEVE`)

1. `seve-gateway` — Docker Compose Empty, domaine `https://azoth.cloud` (pont réseau frontend).
2. `n8n` système — « n8n With Postgres And Worker », `https://n8n.azoth.cloud` (DB postgres dédiée, redis, mode queue).
3. `n8n` pédagogie — `https://pedago.azoth.cloud`.

→ **Ne pas modifier ces applications.** Leur état 503 est à signaler à l'opérateur (arrêt volontaire ou panne).

## Ressources CPU/RAM/stockage

Non mesurables sans SSH/API token. À relever dès que l'accès est rétabli :
`docker ps -a`, `docker stats --no-stream`, `docker network ls`, `docker volume ls`, `df -h`, `free -h`.

## Accès manquants à demander à l'opérateur

1. **Clé SSH autorisée** sur 87.106.53.52 (ajouter la clé publique du ThinkPad dans `authorized_keys`, user dédié non-root) — ou **mot de passe SSH**.
2. **Jeton API Coolify** (UI : Settings → API Tokens, scope read-only suffisant pour l'audit) — à stocker hors Git, ex. `~/.config/mother/coolify.token` (0600).
3. Confirmation de l'état des apps (503) : arrêt volontaire ou panne.

## Compléments session 5 (2026-12-01, LOT 1)

- Candidats testés silencieusement contre `/api/v1/version` (fiche SEVE + fichiers locaux `api*.txt`) : **aucun jeton API valide trouvé** — ne pas retenter en boucle.
- `http://87.106.53.52:8000/login` → 200 (UI Coolify derrière nginx), cookie de session posé (valeur jamais affichée). Aucun numéro de version exposé sans auth.
- SSH : port 22 ouvert ; `debian`, `root`, `azoth`, `admin` refusés en publickey avec les deux clés locales ; le mot de passe du fichier `~/Bureau/VPS` est celui de la **console web IONOS**, pas de SSH.
- Audit lecture seule réalisable sans ces accès : DNS (5 sous-domaines), état proxy (503), état core :8000 (UP). Le reste (docker ps/networks/volumes, ressources, pare-feu, backups) **nécessite SSH ou jeton API** → en attente opérateur.
- Nouvelles refs GitHub vues : tag **v2.0.0-rc.2**, branches `integration/mother-os-v2-rc2` (PC fixe) et `feat/mother-private-cloud-study` (étude cloud privé — coordination, non modifiée).
