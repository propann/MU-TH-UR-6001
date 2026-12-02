# NETWORK-07A — Déploiement privé Alpha (rapport, 2026-12-02)

1. Branche `test/network-07a-alpha` (base `test/network-06b-private-chat`) + `feat/mother-desktop-remote` @74c303f fusionnée sans conflit ; aucun fichier frontend modifié ; production 3210/3230, trading, IONOS intacts.
2. Ports vérifiés libres puis utilisés : Mother recette 127.0.0.1:3220, Private Gateway 127.0.0.1:3240, Caddy (conteneur `caddy:2.8.4-alpine`) 127.0.0.1:8443 ; Ollama 11434 inchangé (non touché), faux Ollama 11435 non utilisé.
3. Config persistante de recette hors Git : `~/.local/share/mother-recette/` (700) — `gateway-token`, `Caddyfile`, `recette.env`, `.motdepasse` (tous 600) ; builds backend `tsc` et frontend `vite` propres.
4. Chaîne validée en local : mauvais mot de passe → 401, bon mot de passe → `/healthz` 200, `/desktop/` 200, asset JS réel 200 (285 647 o), `/api/chat/models` 200, `/api/console/x` → 404 ; jeton interne absent des en-têtes et du corps.
5. Tailscale : `mother-alpha.tail872a97.ts.net` (100.67.97.17) en ligne, MagicDNS OK, `serve status` = « No serve config » (rien d'activé). HTTPS/Serve supposés actifs côté tailnet (à confirmer console admin).
6. COMMANDE À ACTIVER (non exécutée) : `tailscale serve --bg --https=443 --set-path=/ http://127.0.0.1:8443` puis vérification `https://mother-alpha.tail872a97.ts.net` (certificat Tailscale, auth Caddy).
7. ROLLBACK (non exécuté) : `tailscale serve --bg=false 443` (ou `tailscale serve reset`), arrêt conteneur `docker rm -f n07a-caddy`, arrêt processus recette 3220/3240. Aucun Funnel, aucune route de sous-réseau, aucun exit node.
8. Blocage connu : chat SSE réel → HTTP 500 côté backend (contrat moteur simulé), pris en charge par ChatGPT. Mot de passe recette : uniquement dans `~/.local/share/mother-recette/.motdepasse`, jamais loggé ni versionné.
