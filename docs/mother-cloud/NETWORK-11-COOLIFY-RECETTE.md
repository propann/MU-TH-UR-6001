# NETWORK-11 — Préparation recette Coolify (mother-cloud → Alpha, 2026-12-02)

Préparation uniquement : aucune application Coolify modifiée, aucun déploiement lancé.

## Prérequis posés (constatés)
- Nœud Tailscale `mother-cloud` (100.95.193.27) Running sur web-01, MagicDNS actif côté hôte.
- `https://mother-alpha.tail872a97.ts.net` → 401 sans auth depuis l'hôte et depuis un conteneur (transport qualifié).

## Points d'attention pour le conteneur mother-cloud (recette)
1. **DNS** : le DNS Docker ne résout pas `*.ts.net`. Choisir UNE méthode :
   - `dns: 100.100.100.100` dans le compose (DNS MagicDNS Tailscale), ou
   - `extra_hosts: ["mother-alpha.tail872a97.ts.net:100.67.97.17"]`, ou
   - `network_mode: host` (recette uniquement).
2. **TLS upstream** : garder la vérification + SNI `mother-alpha.tail872a97.ts.net`, `flush_interval -1` pour le SSE (Caddyfile.cloud-bridge inchangé — code Cloud sous responsabilité ChatGPT).
3. **Auth** : basicauth navigateur côté cloud (mdp cloud) + `MOTHER_ALPHA_BASIC` (runtime only, jamais versionné) injecté par le pont vers Alpha.

## Tests à rejouer en recette (depuis le conteneur)
- `GET https://mother-alpha.tail872a97.ts.net/` → 401 sans auth.
- Avec credentials Alpha → 200 ; `/api/chat/models` → 200 ; `/api/console/x` → 404.
- Chat SSE réel qwen3.5:0.8b → 200, événements jusqu'à `done`, annulation OK.
- Depuis l'hôte IONOS en parallèle : mêmes résultats (déjà partiellement validés, §2 du rapport d'exécution).

## Rollback recette
Retirer le conteneur recette ; ne toucher ni aux apps Coolify existantes, ni à DuckDNS, ni à Alpha.
