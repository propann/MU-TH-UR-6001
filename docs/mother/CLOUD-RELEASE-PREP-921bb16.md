# Préparation release Cloud — paquet 921bb16 (2026-12-03)

## Paquet local qualifié (chaîne RELEASE-ENGINEERING-01)

- Fichier : `mother-release-921bb16.tar.gz` (50 Mo)
- SHA256 : `66b0a0928cfa858e6c20c8df158221f7bbe1dc064c97d2331f47e2d5646a6b8a`
- `etc/VERSION.json` embarque `gitSha 921bb16ade9d649f53ec5e5fce30e3eec661d42b`
- 4 modules vérifiés dans le paquet : Core, Desktop, Sonic Studio, Command Arcade
- Tests : 449/449 (incl. non-régression DESKTOP-ACTIVATION-01)
- Recette 3250 : NOMINAL, 21 modules, 0 erreur console (http://127.0.0.1:3250/desktop)

## Contenu du correctif (PR #43, develop 04e3f81)

- healthz tolérant texte/JSON, inventaire modules isolé (plus de faux "hors ligne")
- états réels dans le menu (on/planned/off), Arcade unique, version réelle (build-info)
- command-arcade déclaré avec sonde réelle

## Procédure Cloud (Beta, après autorisation opérateur)

1. Build image depuis develop `04e3f81` (mêmes invariants : Coolify ID 8, `traefik.docker.network=coolify`, volumes persistants, auth, domaine).
2. Sauvegarde des volumes IONOS existants + rollback testé avant déploiement.
3. Déploiement, vérification HTTPS + auth, persistance après redémarrage.
4. Recette opérateur sur l'URL Cloud : Desktop, modules, voyants, version.
5. Aucune IA sur IONOS. Aucune donnée migrée sans autorisation distincte.
