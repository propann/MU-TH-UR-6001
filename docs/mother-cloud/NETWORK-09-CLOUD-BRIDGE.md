# NETWORK-09 — Mother Cloud Bridge (2026-12-02, branche feat/network-09-cloud-bridge)

## Architecture cible (adresse officielle conservée)
`https://mu-th-ur-6001.duckdns.org` (DNS A → 87.106.53.52, inchangé) → IONOS/Coolify (Traefik/Caddy, TLS LE) → `mother-cloud` (nœud Tailscale) → `https://mother-alpha.tail872a97.ts.net` (Tailscale Serve, tailnet only) → Caddy 127.0.0.1:8443 (basicauth + Bearer interne) → Private Gateway 3240 → Mother 3220. DuckDNS n'est jamais remplacé par MagicDNS.

## LOT 1 — Audit ciblé (résultats réels)
- DuckDNS `mu-th-ur-6001.duckdns.org` → 87.106.53.52 (OK). Config Cloud existante : `docs/mother-cloud/` (Coolify FIX-CLOUD-01, domaine duckdns, secrets runtime uniquement).
- Tailscale : Serve 443 **actif** (opérateur, tailnet only) ; tests réels depuis Alpha : HTTPS sans auth → 401, avec auth → 200 (`/healthz`, `/desktop/`, `/api/chat/models`), `/api/console/x` → 404. Aucun nœud IONOS dans le tailnet (alpha/beta/omarchy seulement). NETWORK-08 non livré → base `test/network-07a-alpha`.

## LOT 2 — Enrôlement IONOS (préparé, NON appliqué ; aucune clé créée/versionnée)
Commandes : `curl -fsSL https://tailscale.com/install.sh | sh` puis `sudo tailscale up --hostname=mother-cloud --auth-key="$MOTHER_CLOUD_AUTHKEY"` (clé générée dans la console admin, à usage unique, jamais versionnée). Politique ACL minimale proposée (à valider opérateur, non appliquée) : `{"action":"accept","src":["mother-cloud"],"dst":["mother-alpha:443"]}` — Cloud→Alpha 443 uniquement ; rien vers Beta/Windows/Ollama/Docker/Quant/console. Vérifier les permissions cumulatives de la politique existante avant toute modification.

## LOT 3 — Reverse proxy (recette validée, prod en attente IONOS)
`components/super-ia/install/caddy/Caddyfile.cloud-bridge` : TLS upstream validé + SNI `mother-alpha.tail872a97.ts.net`, `flush_interval -1` (SSE sans buffering), basicauth obligatoire, bind loopback en recette, Host/Origin transmis, aucun jeton interne exposé côté cloud. Recette : Caddy 18444 → alpha HTTPS testé : 401 sans auth, 200 avec auth, desktop/models OK, admin 404 (voir rapport de recette). Comportement si Alpha indisponible : Caddy → 502 (proxy) ; ancienne instance conservée jusqu'à qualification complète.

## LOT 4 — Recette isolée
Chaîne testée sans toucher DuckDNS/IONOS : HTTPS Tailscale 443 (401/200), Desktop + assets JS/CSS, catalogue modèles, refus routes admin, aucun secret dans les réponses. Panne/reconnexion Alpha : à qualifier côté Beta (NETWORK-07B) — reconnexion automatique Tailscale, Caddy 502 tant que Alpha down.

## LOT 5 — Bascule & rollback
Bascule : pointer le domaine duckdns (inchangé) vers le nouveau pont uniquement après qualification Beta complète ; conserver l'ancienne instance. Rollback : `tailscale serve --https=443 off` côté Alpha + retrait du nœud `mother-cloud` (`tailscale logout` / console admin) + restauration DNS/proxy IONOS antérieur. Aucun Funnel, aucune exposition directe des moteurs IA, Windows/trading/Arcade intacts.
