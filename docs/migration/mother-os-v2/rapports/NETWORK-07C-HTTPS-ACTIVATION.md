# NETWORK-07C — Activation HTTPS privée (rapport, 2026-12-02)

1. Base `test/network-07a-alpha` ; SHA de recette : services 3220 (Mother), 3240 (Gateway), 8443 (Caddy `caddy:2.8.4-alpine`) tous actifs et vérifiés.
2. Caddyfile recette adapté : écoute `http://127.0.0.1:8443, http://mother-alpha.tail872a97.ts.net:8443` avec `bind 127.0.0.1` ; `ss -tlnp` confirme le socket 127.0.0.1:8443 uniquement.
3. Tests réels avec `Host: mother-alpha.tail872a97.ts.net` : sans authentification → **401** (pas de réponse vide), avec mot de passe recette → **200** sur `/healthz`.
4. Tailscale : MagicDNS `tail872a97.ts.net`, `mother-alpha.tail872a97.ts.net` en ligne ; `serve status` = « No serve config » ; aucune ACL modifiée ; HTTPS tailnet à confirmer côté console admin (CertDomains null en CLI).
5. COMMANDE PRÉSENTÉE, EN ATTENTE D'AUTORISATION : `tailscale serve --bg --https=443 --set-path=/ http://127.0.0.1:8443` — non exécutée. Rollback ciblé : `tailscale serve --https=443 off`. Aucun Funnel.
6. Après activation (à faire sur autorisation) : vérifier certificat HTTPS, 401 sans auth, 200 avec auth, Desktop + assets, `/api/chat/models`, routes admin 404, aucun secret exposé.
7. Hors périmètre : production 3210/3230, Windows, IONOS, Ollama 11434, bots, pipeline chat HTTP 500 (ChatGPT).
