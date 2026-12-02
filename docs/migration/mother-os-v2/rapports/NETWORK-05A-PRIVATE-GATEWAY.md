# NETWORK-05A — Passerelle privée Mother (rapport, 2026-12-02)

1. Base `integration/nostromo-v2-unified`, branche `feat/mother-private-gateway` ; recette isolée loopback, aucun accès public ni Funnel, Ollama non exposé.
2. Composant : `components/super-ia/src/web/private-gateway.ts` (réutilise le jeton LAN `lan-auth.ts`, écoute 127.0.0.1 uniquement, backend 127.0.0.1:3230, port 11434 refusé).
3. Cause du 403 sur `/desktop/` en recette : contrôle same-origin comparant `Origin` (port passerelle) au `Host` (port backend) — POST du cockpit refusés 403 derrière proxy.
4. Correctif `src/web/server.ts` : une Origine dont l'hôte est dans l'allowlist Host (loopback/.local/IP locale/`MOTHER_ALLOWED_HOSTS`) est acceptée ; toute origine externe reste 403 (CSRF, Host, Origin préservés).
5. Auth : `Authorization: Bearer <jeton LAN>` obligatoire (401 sinon), jeton relu à chaque requête ; routes filtrées 403 : `/api/console/*`, `/api/obsidian/token`.
6. Tests `tests/private-gateway.test.mjs` : GET, POST, auth, filtrage admin, SSE streaming, gardes loopback/Ollama — exécutés avec `web.test.mjs` et `lan-auth.test.mjs`.
7. Installation : `npm run build && node dist/web/private-gateway.js` (ou `startPrivateGateway`), puis `tailscale serve --bg https://<magicdns-alpha> http://127.0.0.1:<port>` ; jeton via `/api/obsidian/token` en loopback.
8. Retour arrière : supprimer la branche / arrêter le processus de passerelle et la commande `tailscale serve` ; aucune modification de la production, de Windows ou d'IONOS ; aucun secret versionné.
