# SECURITY — Mother Cloud (threat model, session 6, base RC2)

Date : 2026-12-01. Branche `integration/mother-cloud-rc2`.
Revue détaillée de la façade : `GATEWAY-SECURITY.md`.

## Règles

- **Aucun secret dans Git, Drive, Obsidian ou les logs** : clés WireGuard dans le volume
  `wg-config` (0600), mots de passe/tokens uniquement dans les secrets Coolify ou fichiers
  locaux 0600. Ne jamais afficher de secret (empreintes seulement).
- Clé SSH dédiée IONOS : `~/.ssh/id_ionos_mother` (publique à installer par l'opérateur,
  privée jamais copiée). Pas de `PermitRootLogin` par mot de passe.
- Pare-feu VPS : deny-by-default ; 443 (proxy) exposé ; 51820/udp WireGuard uniquement
  après validation explicite ; 8000 (Coolify) restreint si possible.
- Ne pas exposer Mother publiquement avant la Phase 2 d'authentification (identités
  individuelles + sessions signées).

## Menaces couvertes

| Vecteur | Mesure |
|---|---|
| Exposition directe des services internes | `mother-private` internal ; port app publié 127.0.0.1 uniquement (vérifié) ; seul Traefik exposé |
| DNS-rebinding / mauvais Host | `MOTHER_ALLOWED_HOSTS` → 421 (testé localement) |
| Accès non authentifié (Phase 1) | aucun domaine public ; accès par tunnel SSH/WG uniquement |
| Accès non authentifié (Phase 2) | sessions cookie signées + identités individuelles + révocation (à construire) |
| Fuite de secrets | `.env.example` sans valeurs ; secrets Coolify ; scan secrets du dépôt avant push |
| Perte de données | restic chiffré + rétention + snapshots VPS + copies locales hors ligne par poste |
| Appairage non autorisé | empreintes SHA256 hors bande ; révocation ; heartbeats (Mother Link, inchangé) |
| Contournement proxy | test d'accès direct refusé sur l'interface LAN (port non publié) |
| Logs | json-file 10m x3 ; aucun secret logué |
