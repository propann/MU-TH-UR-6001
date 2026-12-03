# CONSOLIDATION-02 — Registre des correctifs de consolidation (2026-12-03)

Branche : `integration/nostromo-v2-unified` (aucune branche dédiée pour les hotfixes).

## CLOUD-HOTFIX-01 — Traefik docker network (2026-12-03)

### Diagnostic réel IONOS (fourni)
App Coolify ID 8, commit déployé 5f27c99. DNS + Let's Encrypt + TLS 1.3 OK. Timeout HTTP
après négociation TLS. Le gateway appartient à 3 réseaux Docker ; Traefik résolvait son IP
sur `mother-private` (inaccessible depuis Traefik) faute de label `traefik.docker.network`.

### Correctif
`components/mother-cloud/docker-compose.yml` — label ajouté sur `mother-gateway` :
```yaml
    labels:
      - "traefik.docker.network=coolify"
```
- **Compatibilité locale préservée** : le label est inerte sans Traefik (compose local inchangé).
- **Non-régression** : `components/mother-cloud/tests/traefik-network-label.test.mjs`
  (4/4 OK) vérifie la présence du label, l'absence de `mother-private` dans les labels Traefik,
  l'auth runtime `MOTHER_GATEWAY_BASIC_HASH` et le bind `127.0.0.1:8443` inchangés, et qu'aucun
  autre service ne porte ce label. `docker compose config` valide (label rendu
  `traefik.docker.network: coolify`).
- Contraintes respectées : pas de nouveau réseau Traefik vers mother-private, auth préservée,
  aucun changement DNS/certificat/volumes, aucune nouvelle app Coolify.

### Procédure de mise à jour de l'app Coolify existante (opérateur)
1. Mettre à jour la branche source de l'app ID 8 vers `integration/nostromo-v2-unified`
   (Base Directory `/components/mother-cloud` inchangé) — **redéploiement in-place de l'app
   existante**, aucune création d'application.
2. Vérifier que les variables runtime existantes sont intactes (dont `MOTHER_GATEWAY_BASIC_HASH`,
   jamais en buildtime). Aucun changement de volumes.
3. Déployer, puis vérifier depuis l'extérieur :
   `curl -sI https://mu-th-ur-6001.duckdns.org/healthz` → 200 (healthz public) ;
   `curl -sI https://mu-th-ur-6001.duckdns.org/` → 401 (auth préservée) ;
   plus de timeout après négociation TLS.
4. Rollback : redéployer le commit précédent (5f27c99) sur la même app ID 8.

**Aucun déploiement effectué par l'agent** — en attente de validation opérateur.
