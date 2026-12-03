# GIT-SANITATION-01 — Sécurisation & réduction contrôlée (2026-12-03, base 9f36f7a)

Aucune branche supprimée, aucun force-push, aucun reset/clean, aucun développement fonctionnel.

## LOT 1 — Travaux locaux
- **5 fichiers suivis modifiés (travail utilisateur)** sauvegardés hors dépôt, perms 700/600, intégrité vérifiée : `~/.local/share/mother-backups/travail-utilisateur-1796285179/` (SHA256SUMS `3eb4c7a1…`, `sha256sum -c` OK). Originaux conservés en place. Non commités (attente autorisation).
- **17 fichiers non suivis** = 16 icônes/favicon `apps/mother-desktop/public/icons/` + `install/mother-capabilities.manifest.json` : assets d'identité/générés → à suivre avec la prochaine livraison desktop (pas de .gitignore modifié).

## LOT 2 — Sauvegarde Git
- Bundle complet : `~/.local/share/mother-backups/MU-TH-UR-6001-sanitation-01.bundle` (600), `git bundle verify` OK, **restauration testée dans dépôt isolé : 182 refs**, canonique retrouvée @9f36f7a. SHA256 du bundle : `0fa8f23061ece44f8ad3d9b8a26df42d4c445387c6d88c052fc733c11420f0e3`.

## LOT 3 — Branches classe A (46 hors main/develop/canonique)
- **Toutes ancêtres de la canonique** (vérifié `merge-base --is-ancestor`) → historique préservé par la canonique.
- 40/46 déjà couvertes par un tag `archive/*` ; 6 sans tag (feat/alpha-creative-finalisation, desktop-restore-01/02, mother-command-arcade, +2) → tags d'archive à créer après validation opérateur (réutiliser la convention existante, pas de multiplication).
- Détail CSV : `/tmp/classeA.csv` (46 lignes : branche|SHA|date|ascendance|tag).
- **Candidats suppression (après autorisation)** : les 46 classe A une fois tags posés. main/develop/canonique exclus.

## Suivi
- Prochaine étape (mission suivante) : poser les tags manquants, présenter la liste exacte de suppression à l'opérateur, puis supprimer avec `git push origin --delete` après autorisation explicite.
