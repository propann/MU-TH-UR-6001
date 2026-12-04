# Déploiement release 427d0e2 — toutes machines (2026-12-04)

SHA develop : `427d0e2` (inclut correctifs Sonic qualifiés ALPHA-B 27bcd86 via PR #50) · tests 467/467 · recette 3250 qualifiée.

## Paquet (durable, privé)

- Emplacement Alpha : `~/.local/share/mother-releases/427d0e2/mother-release-427d0e2.tar.gz`
- SHA256 : `83c61a60b6911d592d3f093ec501a0bcd4d26899819bbb95e7fba70ef876bd49` (voir `MANIFEST-sha256.txt`)
- 4 artefacts vérifiés : Core, Desktop, Sonic Studio, Command Arcade.
- Transmission BETA : paquet + manifeste prêts dans `~/.local/share/mother-releases/427d0e2/` ; **Beta hors ligne à la transmission (502)** — à renvoyer dès qu'elle est en ligne ; vérifier `sha256sum` == SHA256 ci-dessus.

## Installation locale (BETA, GAMMA — procédure officielle RELEASE-ENGINEERING-01)

```bash
sha256sum mother-release-427d0e2.tar.gz   # doit correspondre au manifeste
~/.local/bin/mother-stop.sh               # libère le port
bash components/super-ia/install/pop-os/install-pop-os-user.sh mother-release-427d0e2.tar.gz --port 3230
~/.local/bin/mother-start.sh
# vérifications : /healthz (build.sha=427d0e2d), /desktop /sonic /arcade = 200
# rollback : restaurer le plus récent ~/.local/share/mother-pop-os.bak-*
# le catalogue SUPERIA_MOTHER_LINK_TARGETS est conservé automatiquement par l'install
```

- Données `var/` jamais écrasées ; backup automatique avant mise à jour.
- GAMMA : ne pas solliciter aujourd'hui ; install identique quand elle sera disponible.

## IONOS (BETA uniquement, après autorisation opérateur)

- Application **Coolify ID 8 historique** exclusivement ; label `traefik.docker.network=coolify`, projet Docker, volumes persistants, authentification, domaine : inchangés.
- Build image depuis develop `427d0e2` ; sauvegarde des volumes existants + rollback testé avant déploiement.
- **Blocage IONOS (2026-12-04)** : incident SSH non résolu — port 22 ouvert sur 87.106.53.52 mais clé publique refusée (`Permission denied (publickey)`), Coolify core :8000 UP (`/api/health` = OK). Déploiement suspendu jusqu'à résolution de l'incident **et** autorisation opérateur explicite.
- **Aucune IA sur IONOS** ; aucune donnée migrée sans autorisation distincte.

## État Alpha

- Prod 3230 : SHA servi `427d0e2d`, routes 200, node-002 (Gamma) online, données préservées (13 backups).
- Recette 3250 : canal indépendant maintenu.
