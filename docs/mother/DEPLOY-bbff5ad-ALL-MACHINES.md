# Déploiement release bbff5ad — toutes machines (2026-12-04)

SHA develop : `bbff5ad` · tests 467/467 · recette 3250 qualifiée.

## Paquet (durable, privé)

- Emplacement Alpha : `~/.local/share/mother-releases/bbff5ad/mother-release-bbff5ad.tar.gz`
- SHA256 : `548727de903ab4a6b0f4d884d52906d03f0e02c7e6ccffb00d80c480fa375c6a` (voir `MANIFEST-sha256.txt`)
- 4 artefacts vérifiés : Core, Desktop, Sonic Studio, Command Arcade.
- Transmission BETA : Taildrop (en attente — Beta hors ligne au 2026-12-04 ; à vérifier à réception : `sha256sum` == SHA256 ci-dessus).

## Installation locale (BETA, GAMMA — procédure officielle RELEASE-ENGINEERING-01)

```bash
sha256sum mother-release-bbff5ad.tar.gz   # doit correspondre au manifeste
~/.local/bin/mother-stop.sh               # libère le port
bash components/super-ia/install/pop-os/install-pop-os-user.sh mother-release-bbff5ad.tar.gz --port 3230
~/.local/bin/mother-start.sh
# vérifications : /healthz (build.sha=bbff5ad4), /desktop /sonic /arcade = 200
# rollback : restaurer le plus récent ~/.local/share/mother-pop-os.bak-*
# le catalogue SUPERIA_MOTHER_LINK_TARGETS est conservé automatiquement par l'install
```

- Données `var/` jamais écrasées ; backup automatique avant mise à jour.
- GAMMA : ne pas solliciter aujourd'hui ; install identique quand elle sera disponible.

## IONOS (BETA uniquement, après autorisation opérateur)

- Application **Coolify ID 8 historique** exclusivement ; label `traefik.docker.network=coolify`, projet Docker, volumes persistants, authentification, domaine : inchangés.
- Build image depuis develop `bbff5ad` ; sauvegarde des volumes existants + rollback testé avant déploiement.
- **Aucune IA sur IONOS** ; aucune donnée migrée sans autorisation distincte.

## État Alpha

- Prod 3230 : SHA servi `bbff5ad4`, routes 200, node-002 (Gamma) online, données préservées (13 backups).
- Recette 3250 : canal indépendant maintenu (`bbff5ad4`).
