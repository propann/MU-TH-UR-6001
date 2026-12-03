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

## LOT 4 — Plan de suppression (PRÉPARÉ, NON EXÉCUTÉ, attente autorisation opérateur)
- Actuel : **89 branches distantes**, 48 locales. Cible après nettoyage : **43 distantes** (89 − 46 classe A) puis 2 permanentes (main, develop) + canonique à terme.
- **46 candidates** : toutes classe A (ancêtres de la canonique, historique préservé), hors main/develop/canonique. 40 déjà taguées archive/*, 6 à taguer avant suppression.
- Commande proposée (par branche, après autorisation) : `git tag archive/<branche> <sha> && git push origin --delete <branche>` — jamais de force-push.
- Exclus : main, develop, integration/nostromo-v2-unified, + branches classe C (utilisées) et E (sonic-lab-finition, risque).

## LOT 5 — Branches divergentes (matrice, AUCUNE intégration faite)
- **Interdiction confirmée** : aucun merge global de feat/sonic-lab-finition (branche ancienne, −49 948 lignes).
- `feat/network-11-ionos` : utile = runbooks NETWORK-11 réels (enrôlement mother-cloud 100.95.193.27 effectué, HTTPS IONOS→Alpha qualifié 401/200, ping 42 ms) → à intégrer sélectivement (docs + Caddyfile), risque faible, tests = relecture + recette.
- `feat/network-10a/10b` : utiles = unités systemd recette + rapports ; déjà partiellement couverts ; intégration sélective des services documentés, tests = build + tests unitaires.
- `feat/auth-02-activation` : utile = runbooks ACL (propositions seulement, aucune ACL appliquée) → intégrer la doc, garder les propositions non appliquées.
- `feat/cloud-coolify-autonomy` : touche components/mother-cloud/ (périmètre ChatGPT) → **bloqué, coordination requise**, aucun merge.

## LOT 6 — Gouvernance
- AGENTS.md relu : SINGLE ENGINEER (dernier) prime sur les anciennes réservations Alpha/Beta (à réconcilier : plus de parallélisme). MES 1.0 à appliquer dans AGENTS.md/GIT-WORKFLOW.md existants (2 branches permanentes à terme, 1 mission, 1 développeur, commits atomiques, tests avant intégration, production identifiable, clôture de mission) — aucune nouvelle arborescence documentaire.

## GIT-SANITATION-02 — Exécution (2026-12-03, autorisation opérateur reçue)
- **42 branches supprimées** par 3 lots avec vérification SHA distant avant chaque suppression (aucune divergence, aucun skip) : 89 → **47 branches distantes**.
- **Contrôle final OK** : main @c1abba0 intacte, develop @22eb2d4 intact, canonique @30d697f intacte, 90 tags archive/* présents, historique accessible, 22 entrées locales intactes.
- Exclusions respectées : feat/alpha-creative-finalisation (worktree), ci/mother-ai-lab (PR #6), classe C/E.
