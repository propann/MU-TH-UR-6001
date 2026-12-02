# NETWORK-07C — Activation HTTPS privée (rapport, 2026-12-02)

1. Base `test/network-07a-alpha` ; SHA `ce8ec7e` ; services recette actifs : Mother 3220, Gateway 3240, Caddy `caddy:2.8.4-alpine` 8443 (vérifiés).
2. Caddyfile recette : `http://127.0.0.1:8443, http://mother-alpha.tail872a97.ts.net:8443` + `bind 127.0.0.1` ; `ss -tlnp` confirme 127.0.0.1:8443 seul. Tests réels Host MagicDNS : **401 sans auth**, **200 avec auth**.
3. Tailscale : MagicDNS `tail872a97.ts.net`, alpha en ligne ; aucune ACL modifiée.
4. Activation tentée avec autorisation opérateur : `tailscale serve --bg --https=443 --set-path=/ http://127.0.0.1:8443` → **BLOCAGE réel** : « Serve is not enabled on your tailnet » (rc=124, `serve status` = « No serve config »). Serve/HTTPS doit d'abord être activé dans la console admin : https://login.tailscale.com/f/serve?node=ni4Mvu7V7C21CNTRL — non modifié par nos soins.
5. Rollback (si activation ultérieure) : `tailscale serve --https=443 off`. Aucun Funnel utilisé. Aucun changement production/Windows/IONOS/Ollama/bots ; pipeline chat HTTP 500 laissé à ChatGPT.
6. Prérequis restants avant activation : activer Serve dans la console admin, puis relancer la commande du point 4 et vérifier certificat HTTPS, 401/200, Desktop + assets, `/api/chat/models`, routes admin 404, aucun secret exposé.
