# Déploiement release 5e50367 — toutes machines (2026-12-04)

SHA develop : `5e50367` (inclut correctifs Sonic 27bcd86 via PR #50 + SAMPLES FIX 01 via PR #51 + Azothwave prod + Asset Store via PR #52 + Memory rename via PR #54 + Darkroom/Creative Lab via PR #55 + UX polish 02 via PR #56/#57) · tests 469/469 SuperIA + 67/67 Sonic REPL + CI 14/14 · recette 3250 qualifiée.

## Paquet (durable, privé)

- Emplacement Alpha : `~/.local/share/mother-releases/5e50367/mother-release-5e50367.tar.gz`
- SHA256 : `c57cf68855157ca154ccf7a042596f57b5190b96e597d213584a350222ed3624` (voir `MANIFEST-sha256.txt`)
- 4 artefacts vérifiés : Core, Desktop, Sonic Studio, Command Arcade.
- Transmission BETA : paquet + manifeste prêts dans `~/.local/share/mother-releases/5e50367/` ; **transmis à Beta le 2026-12-04 (en ligne)** ; vérifier `sha256sum` == SHA256 ci-dessus.

## Installation locale (BETA, GAMMA — procédure officielle RELEASE-ENGINEERING-01)

```bash
sha256sum mother-release-5e50367.tar.gz   # doit correspondre au manifeste
~/.local/bin/mother-stop.sh               # libère le port
bash components/super-ia/install/pop-os/install-pop-os-user.sh mother-release-5e50367.tar.gz --port 3230
~/.local/bin/mother-start.sh
# vérifications : /healthz (build.sha=5e50367d), /desktop /sonic /arcade = 200
# rollback : restaurer le plus récent ~/.local/share/mother-pop-os.bak-*
# le catalogue SUPERIA_MOTHER_LINK_TARGETS est conservé automatiquement par l'install
```

- Données `var/` jamais écrasées ; backup automatique avant mise à jour.
- GAMMA : ne pas solliciter aujourd'hui ; install identique quand elle sera disponible.

## IONOS (BETA uniquement, après autorisation opérateur)

- Application **Coolify ID 8 historique** exclusivement ; label `traefik.docker.network=coolify`, projet Docker, volumes persistants, authentification, domaine : inchangés.
- Build image depuis develop `5e50367` ; sauvegarde des volumes existants + rollback testé avant déploiement.
- **Blocage IONOS (2026-12-04)** : incident SSH non résolu — port 22 ouvert sur <IP-serveur-cloud> mais clé publique refusée (`Permission denied (publickey)`), Coolify core :8000 UP (`/api/health` = OK). Déploiement suspendu jusqu'à résolution de l'incident **et** autorisation opérateur explicite.
- **Aucune IA sur IONOS** ; aucune donnée migrée sans autorisation distincte.

## État Alpha

- Prod 3230 : SHA servi `5e50367d` (PR #51 SAMPLES FIX 01), routes 200, banque Azothwave active (SUPERIA_SONIC_LAB_DIR persisté à la réinstall), catalogue Link préservé, données préservées.
- Recette 3250 : canal indépendant maintenu.
