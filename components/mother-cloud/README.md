# Mother Cloud (RC3)

Composant cloud de Mother OS V2 : déploie le **plan applicatif** Mother
(Core + Desktop + Sonic) sur le VPS IONOS via Coolify, derrière le proxy TLS,
avec persistance des données dans un volume dédié.

## Contenu

- `Dockerfile` — image `mother-cloud:local`, build depuis la racine du dépôt,
  embarquant uniquement les artefacts compilés de `components/super-ia`
  (`dist`, `apps/mother-desktop/dist`, `integrations/sonic-repl/dist`).
  Layout identique au paquet `.deb` (`lib/...`) pour réutiliser les résolutions
  de chemins du serveur telles quelles. Aucun code source, aucun secret.
- `deploy/coolify/docker-compose.yml` — stack Coolify (voir `deploy/coolify/README.md`).
- `deploy/coolify/.env.example` — variables sans secrets.

## Principes

- Réutilise Mother Core, Mother Connect (mTLS), les identités/certificats V06B,
  le registre de modules — **aucun second système d'identité**.
- Aucun service interne (Ollama 11434, Quant, SQLite, admin) exposé :
  seule l'application est publiée, en loopback hôte, derrière le proxy Coolify.
- `MOTHER_ALLOWED_HOSTS` (correspondance exacte) requis pour accepter le domaine
  public du gateway (anti DNS-rebinding, voir `src/web/server.ts`).
- Données dans le volume `mother_cloud_data` ; mises à jour et rollback sans perte.

## Limites connues

- Le DNS public et le certificat TLS sont gérés par le proxy Coolify (pas dans l'image).
- Le VPN WireGuard (hub IONOS) est déployé séparément (voir `WIREGUARD-NETWORK.md`),
  il ne fait pas partie de cette stack Compose.
