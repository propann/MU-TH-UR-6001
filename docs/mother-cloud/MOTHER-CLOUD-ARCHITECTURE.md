# MOTHER CLOUD — architecture (3 briques)

Date : 2026-12-01. Branche `feat/mother-cloud-coolify`. Paquet : `components/mother-cloud/` (testé localement en Docker avec données synthétiques).

```
 Internet ──HTTPS──▶ proxy Coolify (Traefik, azoth.cloud) ──▶ mother-gateway (Caddy, basic auth)
                                                                        │ 127.0.0.1:3230 (même netns)
                                                                        ▼
                                              ┌──────────────── mother-private (internal) ────────────────┐
                                              │  mother-core (loopback strict)   mother-storage   mother-relay (wg) │
                                              └──────────────────────────────────────────────────────────────────┘
                                                                        ▲
                                              WireGuard wg0 (UDP 51820, publication EN ATTENTE validation firewall)
                                                                        ▲
                                              machines domestiques (connexion SORTANTE depuis la box)
```

## Brique 1 — Mother Gateway (`mother-gateway`, Caddy)
- Seule face exposée (via proxy Coolify, domaine `mother.azoth.cloud`).
- Auth : HTTP Basic (hash bcrypt injecté au démarrage depuis le secret `MOTHER_GATEWAY_BASIC_HASH` via template sed — les `$` du hash interdisent la substitution d'env Caddyfile).
- `/healthz` public ; tout le reste 401 sans credentials. Core en loopback strict (`network_mode: service:mother-gateway`), `Host` forcé à `127.0.0.1:3230` (anti DNS-rebinding du core).
- TODO Phase 2 : sessions cookie signées côté core (remplacer le basic auth).

## Brique 2 — Mother Storage (`mother-vault` volume + `mother-storage` + restic)
- Volume persistant `mother-vault` (SSD VPS) monté **read-only** dans le core : le cloud sert le coffre, ne l'édite pas directement (une seule autorité d'écriture côté postes).
- `mother-storage` : supervision du volume. MinIO/PostgreSQL volontairement non retenus (Markdown + petites pièces jointes servis par l'API documentaire) ; MinIO documenté comme option si volumétrie PJ explose.
- Versions/restauration : **restic chiffré** (`mother-backups`), rétention 7j/4sem/6mois, `check` partiel à chaque backup.

## Brique 3 — Mother Relay (`mother-relay`, WireGuard + Mother Link)
- WireGuard serveur sur le VPS ; peers = thinkpad, node-001, node-002. **Connexion sortante** depuis la machine domestique (derrière box) — aucun port entrant ouvert côté box.
- Réutilise Mother Link (mTLS 8767/8766, identités existantes) ; le cloud ne fait pas relais de modèles.
- Port UDP 51820 **non publié** en l'état (pare-feu IONOS inchangé, en attente de validation).

## Test local effectué (données synthétiques, 2026-12-01)
- Build image `mother-cloud-core:test` OK (228 Mo).
- `compose up` : 4 services healthy (gateway, core, storage, relay).
- Gateway : `/healthz` 200 ; sans auth → 401 ; mauvais mot de passe → 401 ; avec auth → `/desktop` 200, `/api/vaults` OK.
- Core via gateway : mount coffre synthétique read-only OK, scan → 3 fichiers, recherche « synthétique » → 2 résultats, lecture fichier + sha256 OK.
- restic (profil `backup`) : snapshot saved, rétention appliquée, `check` « no errors were found ».
- WireGuard : `wg0` up, port 51820, peers générés (clés masquées).
- Corrections trouvées par le test : core loopback strict (partage netns), uid 10001, Host forcé, hash bcrypt via template sed, tag restic 0.17.0, secret restic en env.
