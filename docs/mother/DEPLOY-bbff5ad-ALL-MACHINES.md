# Déploiement release 3995135 — toutes machines (2026-12-04)

SHA develop : `3995135` (inclut correctifs Sonic 27bcd86 via PR #50 + SAMPLES FIX 01 c95709e via PR #51) · tests 468/468 SuperIA + 67/67 Sonic REPL · recette 3250 qualifiée.

## Paquet (durable, privé)

- Emplacement Alpha : `~/.local/share/mother-releases/3995135/mother-release-3995135.tar.gz`
- SHA256 : `99d3cc2132adf521637f2e6aaea87c661d3d50d95acd748699598cd0e992bd78` (voir `MANIFEST-sha256.txt`)
- 4 artefacts vérifiés : Core, Desktop, Sonic Studio, Command Arcade.
- Transmission BETA : paquet + manifeste prêts dans `~/.local/share/mother-releases/3995135/` ; **Beta hors ligne à la transmission (502)** — à renvoyer dès qu'elle est en ligne ; vérifier `sha256sum` == SHA256 ci-dessus.

## Installation locale (BETA, GAMMA — procédure officielle RELEASE-ENGINEERING-01)

```bash
sha256sum mother-release-3995135.tar.gz   # doit correspondre au manifeste
~/.local/bin/mother-stop.sh               # libère le port
bash components/super-ia/install/pop-os/install-pop-os-user.sh mother-release-3995135.tar.gz --port 3230
~/.local/bin/mother-start.sh
# vérifications : /healthz (build.sha=3995135d), /desktop /sonic /arcade = 200
# rollback : restaurer le plus récent ~/.local/share/mother-pop-os.bak-*
# le catalogue SUPERIA_MOTHER_LINK_TARGETS est conservé automatiquement par l'install
```

- Données `var/` jamais écrasées ; backup automatique avant mise à jour.
- GAMMA : ne pas solliciter aujourd'hui ; install identique quand elle sera disponible.

## IONOS (BETA uniquement, après autorisation opérateur)

- Application **Coolify ID 8 historique** exclusivement ; label `traefik.docker.network=coolify`, projet Docker, volumes persistants, authentification, domaine : inchangés.
- Build image depuis develop `3995135` ; sauvegarde des volumes existants + rollback testé avant déploiement.
- **Blocage IONOS (2026-12-04)** : incident SSH non résolu — port 22 ouvert sur 87.106.53.52 mais clé publique refusée (`Permission denied (publickey)`), Coolify core :8000 UP (`/api/health` = OK). Déploiement suspendu jusqu'à résolution de l'incident **et** autorisation opérateur explicite.
- **Aucune IA sur IONOS** ; aucune donnée migrée sans autorisation distincte.

## État Alpha

- Prod 3230 : SHA servi `3995135d` (PR #51 SAMPLES FIX 01), routes 200, route samples active (banque non configurée = erreur propre), catalogue Link préservé, données préservées.
- Recette 3250 : canal indépendant maintenu.
