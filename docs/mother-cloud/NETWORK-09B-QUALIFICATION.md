# NETWORK-09B — Qualification Core & Cloud Bridge (2026-12-02, feat/network-09b-qualification)

## Priorité 1 — NETWORK-08 (chat HTTP 500) : RÉSOLU
- **Cause exacte** : le faux moteur (11435) ne répondait pas au contrat de vérification du pool (`GET /api/tags` + `POST /api/show` avec `capabilities` incluant `completion` et empreinte conforme) → `LocalOllama.verify` échouait → « Aucun nœud local validé » → HTTP 500. Aucun bug backend.
- **Inférence réelle** qwen3.5:0.8b (digest de63045f…, Ollama 11434) via HTTPS Tailscale : STATUS 200, SSE 7 événements jusqu'à `done` (model=qwen3.5:0.8b, node=pop-os), 1er événement ~1 ms, **annulation OK** (abort après 3 chunks), **modèle respecté**.
- Chaîne qualifiée : Mother 3220 → Gateway 3240 → Caddy 8443 → HTTPS `mother-alpha.tail872a97.ts.net` → Cloud Bridge recette 18444 (401 sans auth / 200 avec auth / admin 404).

## Priorité 2 — Persistance (PRÉPARÉE, NON ACTIVÉE)
Unités systemd user dans `components/super-ia/install/systemd-user/` (core 3220, gateway 3240, caddy 8443) : `Requires`/`After` en chaîne, `Restart=on-failure`, `KillMode=mixed`, `TimeoutStopSec=10`, journaux journald, health checks (`/healthz` 200 côté core, 401 attendu côté gateway/caddy). Activation : `systemctl --user enable --now …` après validation opérateur.

## Priorité 3 — Cloud Bridge
- `Caddyfile.cloud-bridge` revu : **auth utilisateur Cloud** = basicauth (1 seul mot de passe navigateur) ; **auth technique Cloud→Alpha** = identité Tailscale du nœud `mother-cloud` (ACL tag) ; **Bearer interne** injecté uniquement par le Caddy local d'Alpha (8443). TLS upstream jamais désactivé, SNI alpha, SSE `flush_interval -1`. Aucun secret versionné.
- **POST chat réel** avec `Origin: https://mu-th-ur-6001.duckdns.org` via la chaîne : **200**, SSE complet (7 events, done) — gateway accepte les 2 origines publiques configurées.
- **ACL proposée (non appliquée)** : tags `tag:cloud` → `tag:alpha:443` uniquement ; aucune règle vers Beta/Windows/Ollama/Docker/Quant/console ; règles cumulatives existantes à vérifier en console admin avant toute modification.
- **Rollback corrigé** : `tailscale serve --https=443 off` + retrait du nœud cloud **sans toucher** l'accès privé Alpha/Beta (MagicDNS direct inchangé) ; restauration du proxy Cloud IONOS antérieure.

## Priorité 4 — IONOS (préparé, aucune modification)
Enrôlement sécurisé : install Tailscale, `tailscale up --hostname=mother-cloud --auth-key=$MOTHER_CLOUD_AUTHKEY` (clé console admin, usage unique, jamais versionnée), tag `tag:cloud`. Recette proxy isolée : Caddyfile.cloud-bridge sur port loopback. Aucun changement DuckDNS/IONOS sans autorisation ; aucun Funnel.

## SHA et anomalies
- SHA : feat/network-09-cloud-bridge @8450a31 (base) ; commits de cette branche à suivre. Anomalie restante : qualification depuis Beta (réseau physique) non faite ici ; chat HTTP 500 résolu (cause = contrat moteur simulé, pas le backend).
