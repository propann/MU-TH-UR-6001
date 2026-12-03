# CONSOLIDATION-01 — Cartographie, dette technique, Cloud (2026-12-03)

Gel des fonctionnalités observé. Aucune fusion, aucun déploiement effectué.

## LOT 1 — Cartographie Git
- 77 branches distantes, 47 locales, 42 tags `archive/*`, 6 PR ouvertes (#3–#8, toutes → develop).
- **Meilleure base de convergence : `integration/nostromo-v2-unified` @c822745** (tests 415/415 historiques) : `develop`, `integration/mother-os-v2-rc2` @9160e6b et `research/quant-lab-v2` @a893c53 y sont **déjà fusionnés** ; `main` @c1abba0 = 1 commit au-dessus de l'ancien socle, 576 derrière.
- Code unique restant (commits non intégrés à unified) : `feat/alpha-creative-finalisation` 8, `feat/cloud-canonical-desktop` 13, `feat/cloud-coolify-autonomy` 39, `feat/auth-02-activation` 27 — toutes enracinées sur c822745, intégrables sans conflit par diff.

## LOT 2 — Dette technique (P0>P3)
- **P0** : aucun. Services privés non exposés publiquement (vérifié NETWORK-09/10 : gateway loopback, Ollama non exposé, Serve tailnet-only).
- **P1** : branches à intégrer (4 ci-dessus) ; branche `main` en retard (PR #3 develop→main ouverte).
- **P2** : 17 fichiers src référencent encore Obsidian (bridge en transition, à borner) ; 1 placeholder « non implémenté » dans le desktop (Projects/Automation/Quant) ; doublon processus historique 3220 (REWIRE-01 §1.3).
- **P3** : incohérences doc (rapports datés vs état réel), IP LAN codées en dur côté plugins (192.168.2.132, 192.168.1.50), Coolify UI :8000 exposé (risque noté REWIRE-01).
- Données persistantes : `~/.superia` (docs versionnés, assets-store sha256, connect, watch sqlite) + backups bundle vérifiés.

## LOT 3 — Cloud
- Desktop canonique : `feat/cloud-canonical-desktop` @6e4badb (84 fichiers, +19 909) — candidat unique pour le déploiement Coolify.
- Config existante : `components/mother-cloud/` (docker-compose.yml, Dockerfile, coolify-app.yml, gateway/) ; domaine `mu-th-ur-6001.duckdns.org` → 87.106.53.52, TLS LE via Traefik/Coolify ; healthz attendu `/healthz`.
- **Blocages mise en production** : aucun accès shell IONOS (NETWORK-11 : SSH publickey refusé, clé = console admin requise) ; commit déployé non vérifiable sans accès ; DNS/HTTPS OK côté docs.
- Déploiement minimal proposé : app Coolify dédiée (branche `feat/cloud-canonical-desktop`, Base Directory du desktop), domaine duckdns, healthz — indépendant des machines locales (Alpha/Beta) pour le Command Deck statique.

## LOT 4 — Prochaines étapes
1. Intégrer les 4 branches sur unified (ordre : alpha-creative → cloud-canonical → auth-02 → cloud-coolify-autonomy avec coordination ChatGPT).
2. Fermer PR #3 (develop→main) après revue. 3. Demander l'accès IONOS (clé SSH ou console) pour NETWORK-11 puis déploiement Coolify minimal.
