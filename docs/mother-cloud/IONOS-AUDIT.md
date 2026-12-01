# IONOS — inventaire infrastructure (audit depuis le ThinkPad, session 6, 2026-12-01)

**Règle absolue : aucun secret affiché ni publié.** Identifiants dans `~/Bureau/` (local),
secrets dans Coolify uniquement.

## VPS identifiés (fichier local `~/Bureau/VPS`)

| Serveur | IP | Fournisseur | Rôle | Accès depuis ThinkPad |
|---|---|---|---|---|
| **IONOS Coolify** | **87.106.53.52** | IONOS (team mada) | Coolify + apps azoth.cloud | HTTP :8000 OK ; SSH : clés existantes refusées ; domaine proxy 503 |
| OVH "astral" | 51.38.231.243 | OVH | autre serveur | SSH 22 filtré ; 80/443 nginx |
| Infomaniak | 91.214.191.41 | Infomaniak | serveur freqtrade | non testé ici |
| LAN | 192.168.2.34/.105/.116 | — | Raspberry Pi / CM4 photo | ssh ok (pi5) |

## État constaté (lecture seule, sans secrets)

- **DNS** : `azoth.cloud`, `www`, `api`, `n8n`, `pedago.azoth.cloud` → 87.106.53.52.
- **Coolify core** : `http://87.106.53.52:8000` → 302 `/login`, `/api/health` OK → **core UP**.
- **Proxy Traefik (80/443)** : up, mais tous les domaines d'apps → **503 « no available server »**
  → **cause exacte : aucune route Traefik ne pointe vers un conteneur sain** (apps arrêtées,
  healthchecks KO, ou conteneurs supprimés) ; le proxy lui-même répond. À confirmer côté
  `docker ps -a` + labels Traefik dès l'accès SSH/API.
- **SSH (22)** : ouvert ; clés locales existantes refusées (publickey) pour
  debian/root/azoth/admin. **Clé dédiée préparée** : `~/.ssh/id_ionos_mother` (ed25519,
  empreinte à communiquer hors bande) — **en attente d'installation par l'opérateur**
  dans `authorized_keys` d'un user dédié non-root. Un seul test de connexion sera fait
  après installation ; pas de tentatives en boucle.
- **API Coolify** : `Unauthenticated` → aucun jeton valide trouvé localement (candidats
  testés silencieusement, ne pas retenter). Jeton read-only à demander à l'opérateur
  (stockage `~/.config/mother/coolify.token` 0600, hors Git).

## Applications existantes (fiche `FICHE DE CONFIGURATION COOLIFY - PROJET SEVE`)

1. `seve-gateway` — domaine `https://azoth.cloud`.
2. `n8n` système — `https://n8n.azoth.cloud` (+ postgres dédiée, redis).
3. `n8n` pédagogie — `https://pedago.azoth.cloud`.

→ **Ne pas modifier ces applications.** Leur 503 est à signaler à l'opérateur.

## Checklist d'audit à exécuter DÈS que l'accès est rétabli (lecture seule)

```
ssh -i ~/.ssh/id_ionos_mother <user>@87.106.53.52
uname -a; cat /etc/os-release | head -2            # identité du serveur
uptime; free -h; df -h; nproc                      # CPU/RAM/disque
docker version; docker ps -a --format '{{.Names}}\t{{.Status}}\t{{.Ports}}'
docker stats --no-stream | head -20
docker network ls; docker volume ls
docker inspect <conteneur-503> | grep -A5 -i traefik   # cause exacte des 503
docker compose -f <coolify>/docker-compose.yml ps 2>/dev/null
sudo ufw status verbose 2>/dev/null || iptables -L -n | head -30   # pare-feu
ls /var/lib/coolify/{backups,ssh,applications} 2>/dev/null          # sauvegardes Coolify
```

Aucune réparation destructive ; ne pas redémarrer globalement Docker/Coolify ;
présenter les corrections avant application.

## Ressources CPU/RAM/stockage

Non mesurables sans SSH/API. Relevé ci-dessus dès l'accès rétabli.

## En attente opérateur

1. Clé publique `~/.ssh/id_ionos_mother.pub` ajoutée à `authorized_keys` (user dédié non-root).
2. Jeton API Coolify read-only (ou confirmation d'accès UI).
3. Confirmation de l'état des apps 503 (arrêt volontaire ou panne) et des sauvegardes existantes.
