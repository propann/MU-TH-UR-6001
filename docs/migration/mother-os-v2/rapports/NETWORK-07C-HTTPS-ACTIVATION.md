# NETWORK-07C — Activation HTTPS privée (rapport, 2026-12-02, run 2)

1. Base `test/network-07a-alpha` ; SHA `20c7b55` ; services recette actifs : Mother 3220, Gateway 3240, Caddy 8443 (conteneur `n07a-caddy` up).
2. Caddy : socket confirmé `127.0.0.1:8443` seul (`ss -tln`) ; avec `Host: mother-alpha.tail872a97.ts.net` → **401 sans auth**, **200 avec auth**, `/desktop/` 200, `/api/chat/models` 200, `/api/console/x` 404.
3. Activation retentée (autorisation opérateur maintenue) : `tailscale serve --bg --https=443 --set-path=/ http://127.0.0.1:8443` → **BLOCAGE persistant** : « Serve is not enabled on your tailnet » (rc=124) ; `serve status` = « No serve config ». Activation Serve à faire d'abord dans la console admin : https://login.tailscale.com/f/serve?node=ni4Mvu7V7C21CNTRL (non modifiée par nos soins). Aucune ACL élargie.
4. Rollback documenté (rien n'a été activé) : `tailscale serve --https=443 off`. Aucun Funnel. Production 3210/3230, Windows, IONOS, Ollama 11434, bots intacts ; pipeline chat HTTP 500 non touché (ChatGPT).
5. Dès Serve activé côté admin : relancer la commande du point 3 puis vérifier certificat HTTPS, 401/200, Desktop + assets, catalogue modèles, routes admin 404, aucun secret exposé.
