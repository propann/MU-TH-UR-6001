# SECURITY — Mother Cloud

Date : 2026-12-01. Branche `feat/mother-cloud-coolify`.

## Règles

- **Aucun secret dans Git, Drive, Obsidian ou les logs** : clés WireGuard dans le volume `wg-config` (0600), mots de passe/tokens uniquement dans les secrets Coolify ou fichiers locaux 0600 (`~/.mother-thinkpad/coolify.token`, `candidates.txt`).
- Ne jamais afficher de secret dans le chat/les rapports (empreintes seulement, ex. `abcd…wxyz`).
- Clés SSH : ajouter la clé publique du ThinkPad côté VPS plutôt que mot de passe ; sudo par clé, jamais de `PermitRootLogin yes` avec mot de passe.
- Pare-feu VPS : deny-by-default ; seul 443 (proxy) ouvert ; 51820/udp WireGuard uniquement après validation explicite ; 8000 (Coolify) restreint au loopback/firewall si possible.

## Menaces couvertes

| Vecteur | Mesure |
|---|---|
| Exposition directe des services internes | réseau `mother-private` internal ; seul le gateway publié via proxy |
| Accès non authentifié | 401 sans cookie session ; TLS ; HSTS ; CSP (Caddyfile) |
| Fuite de secrets | .env.example sans valeurs ; secrets Coolify ; scan `secret-scanner` du dépôt (super-ia) en CI |
| Perte de données | restic chiffré + rétention ; snapshots VPS ; copies locales hors ligne chaque poste |
| Appairage non autorisé | empreintes SHA256 échangées hors bande ; révocation → 403 ; heartbeats signés |
| Compromission d'un nœud | mTLS mutuel, révocation de certificat, aucun secret transmis par le réseau |

## Audit en cours / à faire

- Jeton API Coolify : à créer en **read-only** pour l'audit, puis révoquer après usage.
- Apps existantes 503 : à expliquer (arrêt volontaire ?) avant tout déploiement.
- Scan des dépôts : `node dist/index.js security scan` (super-ia) exécuté en CI ; à relancer sur la branche cloud.

## Addendum FIX-CLOUD-01 (2026-12-01, branche feat/mother-cloud-coolify)

- Suppression du `network_mode: service:mother-gateway` (cause du crash runc PID/EOF) :
  le core a son propre namespace sur `mother-private`, écoute 0.0.0.0 conteneur via opt-in
  `MOTHER_ALLOW_NON_LOOPBACK=1`, **aucun port publié côté hôte** (vérifié), allowlist Host
  `MOTHER_ALLOWED_HOSTS` (421 sinon, testé).
- Gateway : Caddyfile embarqué dans l'image ; hash bcrypt injecté au runtime (jamais dans
  l'image ni les logs) ; refus de démarrer sans hash valide ; `Host` forcé côté proxy ;
  basic auth = protection de **recette**, Phase 2 = sessions signées + identités individuelles.
- Variables : aucun secret en build-time (compose interprétable sans secrets, testé) ;
  secrets runtime validés par les entrypoints (échec propre) ; échapper `$$` si transit par .env.
- WireGuard et restic en profils optionnels : aucun port UDP publié, pare-feu IONOS inchangé.
- Coffre documentaire read-only en recette Cloud ; jamais de `down -v` sur les volumes de production.
