# NETWORK-05A-FIX01 — Passerelle privée Mother (rapport, 2026-12-02)

1. Branche `feat/mother-private-gateway` ; recette loopback isolée, aucun accès public ni Funnel, Ollama non exposé, aucune production/Windows/IONOS.
2. `server.ts` : contrôle Origin initial rétabli (comparaison stricte Origin.host == Host) ; la passerelle réécrit Host/Origin vers le backend après vérification.
3. Cause séparée du GET `/desktop/` → 403 : slash final produisait `rel=""`, cible = racine, refus « Chemin hors du cockpit » ; normalisé en `index.html` (test 200).
4. Passerelle `private-gateway.ts` : jeton propre `gateway-token` (0600, distinct du jeton LAN) ; origines publiques exactes (`MOTHER_GATEWAY_PUBLIC_ORIGINS`) vérifiées avant réécriture ; chemins ambigus refusés (400) et URL normalisée avant filtrage ; liste explicite `REMOTE_ROUTES` (reste → 404).
5. Auth navigateur : jeton passerelle + couche TLS Tailscale Serve → Caddy réutilisé avec son auth existante (hash bcrypt `MOTHER_GATEWAY_BASIC_HASH`, `caddy hash-password`, cf. docs/mother-cloud/COOLIFY-DEPLOYMENT.md) — aucun nouveau système de sessions.
6. Point d'entrée exécutable : `npm run gateway` (`node dist/web/private-gateway.js`, env `MOTHER_GATEWAY_PORT`/`MOTHER_GATEWAY_BACKEND_PORT`/`MOTHER_CONTROL_HOME`).
7. Tests `tests/private-gateway.test.mjs` : 7 tests, négatifs obligatoires OK (401 non authentifié, 403 origines différentes même hostname, 404 routes internes, 400 chemins ambigus) + SSE progressif reçu avant fermeture.
8. Retour arrière : `git revert` du commit ou arrêt de `npm run gateway` + `tailscale serve` désactivé ; aucun secret versionné.
