# NETWORK-10A — Séparation des routes Mother Cloud (préparation, aucune modification IONOS)

Orientation lue : `docs/mother-coordination-2026-12-02` @a4f60c2 — Mother Cloud = mémoire autonome (PostgreSQL métadonnées/mémoire, MinIO fichiers, Qdrant index dérivé, Git code/docs), PAS un simple proxy.

## Trois familles de routes
1. **Interface utilisateur** — servie par Cloud, accessible même si Alpha est arrêté (UI statique + auth Cloud) ; ne proxifie pas vers Alpha.
2. **Memory & documents permanents** — hébergés sur IONOS (PostgreSQL/MinIO/Qdrant) ; routes `/api/docs/*`, `/api/memory/*` servies par Cloud ; aucune exposition directe des bases ; accès Alpha en lecture via ACL tag:alpha uniquement.
3. **IA & calcul lourd** — délégués à Alpha via le pont privé existant (Tailscale Serve → Caddy 8443 → Gateway 3240) : routes `/api/chat*`, `/api/assets/*`, calcul ; Cloud ne fait que rediriger ces préfixes vers `https://mother-alpha.tail872a97.ts.net`.

## Règles
- Ne JAMAIS rediriger toutes les routes vers Alpha : la séparation par préfixes ci-dessus est impérative.
- Rollback Cloud : restaurer le reverse proxy IONOS précédent ; NE PAS désactiver Serve Alpha ; aucune interruption du réseau privé Alpha/Beta (MagicDNS direct intact).
- Aucun Funnel, aucun changement DuckDNS, aucune modification IONOS à ce stade.
