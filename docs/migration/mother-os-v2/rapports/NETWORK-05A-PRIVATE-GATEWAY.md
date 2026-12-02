# NETWORK-05A-FIX02 — Passerelle privée Mother (rapport, 2026-12-02)

1. Branche `feat/mother-private-gateway` (base 86f470c) ; recette loopback isolée ; aucun accès public ni Funnel ; Ollama non exposé ; `apps/mother-desktop/` intact.
2. Jeton passerelle : `randomBytes(32)` (64 hex), stocké 0600 hors Git, **jamais imprimé** (le point d'entrée n'affiche que le chemin du fichier).
3. Query string préservée après validation du chemin (`normalizeGatewayUrl` -> `path + search` transmis au backend ; test `/api/chat/stream?stream=1`).
4. Caddy local `components/super-ia/install/caddy/Caddyfile.mother-private-gateway` : écoute 127.0.0.1:8443, `basicauth` navigateur obligatoire (hash bcrypt `{$MOTHER_GATEWAY_BASIC_HASH}`), `header_up Authorization "Bearer {$MOTHER_GATEWAY_TOKEN}"` vers la passerelle uniquement — le jeton interne n'atteint jamais le navigateur ni le backend (la passerelle le retire avant proxy).
5. En-têtes proxy non fiables nettoyés avant backend : `x-forwarded-*`, `forwarded`, `x-real-ip` ; Host/Origin réécrits vers le backend (contrôle Origin strict de `server.ts` satisfait).
6. Tests `tests/private-gateway.test.mjs` (7 tests) : chaîne complète auth + statiques Desktop + API ; SSE avec preuve que le 1er événement arrive avant la fin effective de la réponse ; négatifs 401/403 origines/404 routes internes/400 chemins ambigus ; gardes loopback/Ollama.
7. Exécution : `npm run build && npm run gateway` + `caddy run --config install/caddy/Caddyfile.mother-private-gateway` ; retour arrière : `git revert` ou arrêt des deux processus, aucun secret versionné.
