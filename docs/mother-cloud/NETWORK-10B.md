# NETWORK-10B — Activation permanente Alpha (rapport, 2026-12-02)

1. Branche `feat/network-10b-activation` (base @3ae454a). Sauvegarde recette : `~/.local/share/mother-backups/mother-recette-1796225253.tar.gz` (600).
2. Remplacement effectué après autorisation opérateur : arrêt des temporaires (PID 24802, process gateway, `docker rm -f n07a-caddy n10a-bridge`) puis `systemctl --user enable --now` des 3 unités. Linger=yes → persistance après fermeture de session. Ports 3210/3230 (production), IONOS, DuckDNS, Arcade, Tailscale Serve : **non touchés**.
3. Résultats réels : core 3220 `/healthz` 200 ; gateway 3240 401 sans jeton ; caddy 8443 401 sans mdp ; **HTTPS** `mother-alpha.tail872a97.ts.net` : 401 sans auth, **200 avec auth**, desktop 200, `/api/chat/models` 200, `/api/console/x` 404 ; chat SSE qwen3.5:0.8b **200**, delta « OK », annulation OK.
4. Résilience : restart individuel gateway → active (401 attendu) ; `kill -9` du core → **reprise automatique** (active, healthz 200) ; caddy active après start-post.
5. Rollback : `systemctl --user disable --now mother-{core,gateway,caddy}-recette` puis relancer les processus temporaires (config restaurable depuis la sauvegarde). Aucun redémarrage machine effectué.
6. SHA : voir `git log` de la branche (base 3ae454a + ce commit).
