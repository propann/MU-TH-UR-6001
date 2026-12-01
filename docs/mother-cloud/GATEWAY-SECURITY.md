# GATEWAY SECURITY — revue de sécurité de la façade Mother Cloud (session 6, base RC2)

Date : 2026-12-01. Branche `integration/mother-cloud-rc2`.
Architecture retenue : **proxy Coolify (Traefik, TLS) en façade publique** + conteneur
`mother-cloud` publié **uniquement sur 127.0.0.1** côté hôte + filtrage `Host` par le core
(`MOTHER_ALLOWED_HOSTS`) + réseau `mother-private` interne. L'ancienne brique Caddy
(basic auth) a été retirée à la convergence.

## Positionnement de l'authentification

- La **basic auth Caddy de la session 5 était une protection de recette**, pas le système
  définitif : elle a été supprimée avec la brique gateway.
- **Phase 1 (recette)** : accès privé uniquement — tunnel SSH (`ssh -L`) ou WireGuard —
  aucun domaine public exposé. Le filtrage `Host` (421 hors allowlist) bloque le
  DNS-rebinding même via le proxy.
- **Phase 2 (à construire)** : identités individuelles + sessions cookie signées côté core
  (remplacer toute auth proxy),见表 THREAT-MODEL.md. Ne pas exposer Mother publiquement
  avant cette phase.

## Checklist de revue (LOT 3)

| Point | État / mesure | Statut |
|---|---|---|
| Contournement du proxy | port publié `127.0.0.1` uniquement (vérifié localement : refus sur l'interface LAN) ; Traefik seul exposé sur 80/443 | OK recette |
| Accès direct au conteneur Core | impossible depuis Internet (pas de publication 0.0.0.0) ; réseau `mother-private` internal pour relay/backup | OK |
| Authentification des routes | aucune en Phase 1 → **accès privé uniquement (tunnel/WG)** ; Phase 2 : sessions signées + identités individuelles | EN ATTENTE |
| Isolation réseau | `mother-private` `internal: true` ; seul `mother-cloud` joint aussi `coolify` (réseau proxy) | OK |
| WebSocket / SSE | le chat IA streame via SSE — à valider à travers Traefik (buffers/timeout) lors du déploiement recette | À TESTER |
| CSRF | Phase 2 (sessions cookie) : jeton CSRF + SameSite=Strict ; en Phase 1, Host allowlist + loopback | À TESTER |
| En-têtes Host / Origin | `MOTHER_ALLOWED_HOSTS` → 421 hors allowlist (testé localement : 421/200) ; Origin à vérifier en Phase 2 | OK recette |
| Téléchargement documentaire | servi par l'API core derrière le filtrage Host ; en Phase 2 : permission par identité + révocation | À TESTER |
| Permissions / révocation | aucune identité en Phase 1 ; Phase 2 : révocation par révocation de session/clé | EN ATTENTE |
| Journaux sans secrets | logs json-file 10m x3 ; aucun secret logué (clés wg masquées, RESTIC_PASSWORD jamais logué) | OK |
| Secrets | uniquement en env/secrets Coolify ; `.env.example` sans valeurs ; `git grep` de contrôle avant push | OK |

## Règles opérationnelles

- Ne jamais exposer Mother publiquement avant la Phase 2 (identités + sessions).
- Premier accès : tunnel SSH dédié (`~/.ssh/id_ionos_mother`, clé publique à installer
  par l'opérateur) ou WireGuard — un seul test de connexion, pas de tentatives en boucle.
- Aucun port interne (Ollama 11434, Quant, SQLite, Mother Link 8765/8766/8767) ouvert sur Internet.
- Les règles peer-only du pare-feu IONOS ne sont pas modifiées sans validation opérateur.
