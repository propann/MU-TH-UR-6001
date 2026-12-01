# RAPPORT NETWORK-EXPANSION-02 — Mother Link (ThinkPad, 2026-12-01)

Branche `feat/nostromo-infra-01` (suite, pas de nouvelle branche). SHA : `git rev-parse HEAD`.

## LOT 1 — Cloud P0 (état réel)
- TLS 443 OK (cert CN=mu-th-ur-6001.duckdns.org, Let's Encrypt YR1), HTTP/2 ouvert, mais
  **aucune réponse backend** (timeout) → app en cours de redéploiement côté opérateur ;
  Traefik :80 répond (302/404), Coolify core :8000 = 200. Recette distante complète à refaire
  via `qualify-remote.mjs` quand le backend répondra. Local ≠ IONOS : non déclaré qualifié.

## LOT 2 — Sécurité (durcissement)
- `validateTelemetry` : une source LLM/chat/assistant ne peut émettre **que** des MessageEvent
  (testé). SecurityEvent unverified/origine non-system déjà rejetés. Anti-rejeu (409), révocation,
  empreintes épinglées : inchangés et testés (14/14 + 9/9 contrats).

## LOT 4 — LAN indépendant
- `src/link/discovery.ts` : mDNS `_mother._tcp.local`, annonce/parse purs testés, TXT
  `auth=pair-required`, `authorized:false` systématique — découverte ≠ autorisation.

## LOT 5 — Résilience
- Démarrage hors ligne **10 ms** (test), file de tâches reprise après crash (running→queued, testé),
  aucun blocage réseau au démarrage.

## LOT 6 — Calcul distribué
- `src/link/routing.ts` `routeJob` : distant si machine authentifiée+autorisée, sinon **local**,
  sinon `unavailable` annoncé + tâche failed — jamais d'attente infinie (3 tests PASS).

## LOT 3 — Raccordement réel
ThinkPad qualifié localement (identité mother-core, 3230, Ollama 4 modèles). PC fixe joignable
(8765/8766), appairage réel en attente (procédure SECURE-ENROLLMENT.md). Windows : kit prêt,
**non qualifié physiquement**. Cloud : backend en redéploiement. Pi : ultérieur.

## Suite
411/411 tests PASS. Prochaines étapes : recette distante cloud à la fin du redéploiement,
appairage PC fixe + tâche synthétique Cloud→PC fixe, puis Windows sur place.
