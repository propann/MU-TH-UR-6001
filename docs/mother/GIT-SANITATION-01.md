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

## GIT-SANITATION-03 — Consolidation sélective (2026-12-03, base fb160a5, 47 branches restantes)

### LOT 1/2 — Familles
- **SONIC** : feat/sonic-lab-finition = branche ancienne, delta sonic-repl = 4 fichiers dont suppression de notre fix `base:'/sonic/'` → décision **E/D** (ne pas intégrer, archiver).
- **CLOUD** : cloud-coolify-autonomy (ChatGPT, bloqué), cloud-canonical-desktop (desktop canonique candidat), mother-cloud-coolify, fix-cloud-02, integration/mother-cloud-rc2 → préserver label Traefik, volumes, projet Docker, auth, Desktop canonique ; décisions **B (sélectif)** pour canonical-desktop, **C** pour les rapports.
- **AUTH** : auth-01-simplification, auth-02-activation, link-security-01 → runbooks/propositions ACL uniquement, **C** (doc), aucune ACL appliquée.
- **NETWORK** : network-09/09b/07a/10a/10b/11 + docs/network-11 + private-gateway + fix/network-remote-chat → utiles = systemd, Caddyfiles, runbooks NETWORK-11 (mother-cloud enrôlé) → **B sélectif** (docs/configs), **A** pour le code déjà intégré.
- **KNOWLEDGE** : mother-memory-ux, obsidian-mcp → KS canonique préservé, décisions **A/C**.
- **Recherche/Quant** : eio-hyperliquid, quant-trading, gamma-gpu-worker, research/* → **protégées**, conservation.

### LOT 3 — PR #6 (ci/mother-ai-lab @cb85e60)
Contenu **déjà intégré** (ancêtre de la canonique, taggé archive). Recommandation documentée : **clôturable après archivage** (fermeture non exécutée, décision opérateur).

### LOT 5 — Matrice (décisions)
- A (déjà intégré) : la majorité du code network/gateway/knowledge.
- B (intégration sélective, par priorité) : 1) docs NETWORK-11 + Caddyfile cloud-bridge, 2) unités systemd recette, 3) desktop canonique (cloud-canonical-desktop) après revue, 4) rapports auth-02.
- C (doc à récupérer) : runbooks auth/network, rapports.
- D/E : sonic-lab-finition (archiver), expérimentations obsolètes.
- F : cloud-coolify-autonomy (coordination ChatGPT requise).

### LOT 6 — Deuxième vague
- Actuel : 47 branches. Récupérables (classe C utiles) : ~10. Archivables après traitement : ~30. À conserver : main, develop, canonique + recherche Quant (4) + coordination (1). **Cible réaliste : ~10-12 branches**. Blocages : cloud-coolify-autonomy (ChatGPT), PR #6 à clôturer sur décision, worktrees à nettoyer après livraison (3 actifs, aucun supprimé ici).

## GIT-SANITATION-04 — Intégration sélective (2026-12-03, base 9abbcbc)

### Récupéré (commit 3a0e672)
- Docs NETWORK-10A/10B/11 (+ exécution réelle) depuis network-10a/10b/11-ionos.
- Unités systemd recette `install/systemd-user/` (systemd-analyze verify OK).
- Runbooks AUTH-01/02 + proposition ACL (aucune ACL appliquée).

### Volontairement écarté
- **cloud-coolify-autonomy** : son compose renomme le projet (`mother-cloud-autonomy`) et supprime `traefik.docker.network=coolify` → viole les invariants de production, écarté intégralement (aucun déploiement IONOS).
- sonic-lab-finition : aucun merge global (tag archive posé en SANITATION-02).
- Recherche Quant / Gamma / trading : préservées, non intégrées en production.

### Tests (LOT 7/8)
- Build backend OK ; tests 15/15 OK (web, markdown, knowledge-studio-02) ; recette 3250 healthz 200. PR #6 : contenu intégralement accessible depuis la canonique (ancêtre cb85e60) — clôture proposée avec commentaire de convergence au prochain manifeste (non exécutée).

### LOT 9 — Manifeste vague 2 (PRÉPARÉ, aucune suppression)
- 47 branches actuelles → **31 candidates** (liste : `docs/mother/GIT-SANITATION-04-vague2.txt`), après exclusions : main, develop, canonique, recherche Quant (4), coordination, cloud-canonical-desktop, cloud-coolify-autonomy, worktree actif (alpha-creative-finalisation), PR ouvertes (#4-#8).
- Cible réaliste après vague 2 : **~10 branches**. Tags archive à poser avant suppression, autorisation opérateur requise. Blocages : PR #4-#8 à traiter, coordination cloud.

## GIT-SANITATION-05 — Vague 2 (2026-12-03, base 7d41328)
- Sauvegarde : bundle `MU-TH-UR-6001-sanitation-05.bundle` vérifié (SHA256 8e56bcbe…), 22 entrées locales intactes.
- Vérification individuelle des 31 candidates (`GIT-SANITATION-05-verif.txt`) : toutes classe C (non-ancêtres), 0 worktree, 0 PR ouverte parmi elles, tags archive à poser (nommage dashé) avant suppression. Contenu utile déjà récupéré sélectivement en SANITATION-04 ; le reste = rapports/obsolete.
- **PR #6 (ci/mother-ai-lab)** : contenu intégralement accessible depuis la canonique (ancêtre cb85e60, taggé) → clôture proposée avec le commentaire de convergence (en attente autorisation).
- **Manifeste définitif** : 31 branches supprimables après tags, 47 → **16 branches** restantes (main, develop, canonique, 4 recherche/Quant, coordination, cloud-canonical-desktop, cloud-coolify-autonomy, alpha-creative-finalisation(worktree), 5 PR ouvertes). Voir GIT-SANITATION-04-vague2.txt + verif.

## GIT-SANITATION-05 — Exécution (2026-12-03, autorisation opérateur)
- **31 branches supprimées** en 3 lots (SHA distant vérifié avant chaque suppression, aucune divergence) : **47 → 16 branches distantes**. 27 tags archive créés+publiés (117 tags archive distants au total).
- **PR #6 clôturée** avec le commentaire de convergence (contenu déjà dans la canonique).
- **16 branches restantes** : main, develop, integration/nostromo-v2-unified, feat/eio-hyperliquid-recherche, feat/quant-trading-independant, feat/gamma-gpu-worker, research/mother-v2-vision, docs/mother-coordination-2026-12-02, feat/cloud-canonical-desktop, feat/cloud-coolify-autonomy, feat/alpha-creative-finalisation (worktree), ci/mother-ai-lab, feat/mother-link, feat/mother-tool-guard, fix/quant-research-ci, feat/sonic-lab-finition (PR ouvertes/historique protégé).
- Contrôle final : canonique @3be8d38 intacte, historique accessible, 22 entrées locales intactes, production 3230/3250 non touchées.
