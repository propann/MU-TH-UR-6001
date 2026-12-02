# NETWORK-11 — IONOS Deployment (rapport d'étape Vibe Beta/Alpha)

Date : 2026-12-02 · Branche : `docs/network-11` (base `feat/network-10b-activation` @9b1f7be).

## ⚠️ Blocage d'accès — lu et traité
Des identifiants root IONOS (IP + mot de passe) ont été collés dans le chat. Ils sont traités comme
**compromis** : je ne les ai pas utilisés, aucun accès SSH/VPS n'a été tenté, et la rotation du mot
de passe + l'audit des logs (`last`, `sshd`, `authorized_keys`) sont des **actions opérateur requises**.
Les LOT 1–3 (inventaire et qualification DEPUIS IONOS) sont donc **en attente d'un accès autorisé**
(fourni par l'opérateur via un canal sûr, ou commandes exécutées par l'opérateur lui-même).

## LOT 1 — Inventaire IONOS : EN ATTENTE OPÉRATEUR
Commandes préparées (à exécuter sur le VPS par l'opérateur, lecture seule) :
`docker ps -a`, `docker volume ls`, `docker network ls`, `ss -tlnp`, `systemctl list-units --type=service`,
`df -h`, `free -h`, `ls /var/lib/coolify`, inventaire des sauvegardes (restic/borg) existantes.
Rien supprimé, rien modifié.

## LOT 2 — Tailscale : proposition d'ACL (avant activation)
- Enrôlement sous le nom `mother-cloud`, même tailnet (`tail872a97`), **sans changer de compte**.
- ACL minimale : `mother-cloud` → `mother-alpha (100.67.97.17):443` uniquement (HTTPS Alpha) ;
  Alpha/Beta inchangés ; **pas de Funnel, pas d'exit node, pas de subnet router**.
- Auth key à usage unique, tag `tag:cloud`, épuisable (`--ephemeral`).

## LOT 3 — Qualification réseau : EN ATTENTE (dépend de LOT 1/2)
Depuis IONOS : `getent hosts mother-alpha.tail872a97.ts.net`, `curl -I https://…:8443/healthz`,
validation certificat (issuer/ SAN/ dates), auth Cloud distincte d'Alpha, `GET /api/chat/models`,
inférence `qwen3.5:0.8b`, streaming SSE + annulation (AbortController), test depuis conteneur de recette.
**Ollama jamais exposé directement** (11434 non publié).

## LOT 4 — Sécurité chat distant : audit code effectué (local, lecture seule)
Sur `feat/cloud-coolify-autonomy:components/mother-cloud/gateway/Caddyfile` :
- allowlist stricte de routes (lecture/écriture documentaire uniquement) ;
- `Host` non autorisé → 421 ; `Origin` absent/incorrect sur écritures → 403 ; Basic Auth bcrypt ;
- **chat distant → 503** (aucune IA publiée sur IONOS dans cette recette) ;
- seul `/healthz` est proxied vers `mother-core:3230`, **sans identifiant transmis** ;
- aucun accès console/terminal/montage/quant ; aucun outil privilégié exposé ;
- pas de PostgreSQL/MinIO/Qdrant ajouté ; pas de fallback IA externe (moteur existant uniquement).
Reste à prouver : tests exécutés (pas seulement lus) + recette navigateur réelle → opérateur.

## LOT 5 — Paquet transmissible à ChatGPT (branche feat/cloud-coolify-autonomy)
- Topologie connue : Alpha `100.67.97.17` (ports 3210/3230/8443, prod inchangée), Beta `100.72.170.51`,
  tailnet `tail872a97` ; Cloud = `mother-cloud` (à enrôler), accès limité à Alpha:443/8443.
- Gateway recette : service unique `mother-gateway:8443`, `MOTHER_PUBLIC_HOST` = domaine de recette
  distinct, `MOTHER_CLOUD_LOOPBACK_PORT=18443`, `MOTHER_ALLOWED_HOSTS=mother-core`,
  `MOTHER_RAG_LEXICAL_ONLY=1`, Basic Auth bcrypt en secret runtime (jamais dans Git).
- Volumes/nom de projet distincts de la production ; aucun montage du coffre réel ; données synthétiques.

## LOT 6 — Actions opérateur requises
1. Rotation du mot de passe root IONOS + audit des accès (credential divulgué dans le chat).
2. Exécuter le LOT 1 sur le VPS (commandes ci-dessus) et transmettre les résultats.
3. Autoriser l'enrôlement Tailscale `mother-cloud` avec l'ACL minimale ci-dessus.
4. Lancer la qualification LOT 3 puis la recette navigateur LOT 4.

Aucun changement DuckDNS, aucune suppression de volume, aucune modification des autres apps IONOS,
aucune modification de la prod Alpha, aucun secret dans Git, aucune fusion.
