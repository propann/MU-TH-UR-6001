# MES-02 — Application technique du standard (2026-12-03, base e25be9c)

## LOT 1 — PR (état réel)
#3 develop→main (159 fichiers, contenu largement convergé dans la canonique) : **ne pas fusionner auto** — réévaluer après transition develop. #5 et #8 : ancêtres de la canonique → contenu intégré → clôturables. #4 (sonic-lab-finition, 400 commits uniques, branche ancienne) et #7 (tool-guard) : non ancêtres → décision opérateur (clôture avec commentaire de convergence recommandée pour #4 ; revue pour #7). Aucune fusion/clôture exécutée.

## LOT 2 — Qualification canonique + transition develop
- Build backend OK (avec build-info), tests 15/15 puis 10/10 (web) OK. develop 22eb2d4 est ancêtre de la canonique 03bffcb→e25be9c.
- **Transition proposée (présentée, non exécutée)** : PR canonique→develop après qualification complète (CI verte), jamais de modification de main cette mission.

## LOT 3 — Protections (proposées, non activées)
main/develop : interdire force-push + suppression, PR obligatoire, checks CI obligatoires (noms exacts à vérifier : jobs des 4 workflows), pas de revue obligatoire (1 développeur), tags release protégés si dispo. Limitation documentée si non disponible.

## LOT 4 — CI réelle
- 4 workflows existants réutilisés, aucun créé. Dernier run canonique : **Mother Link = success**, **Mother AI Lab = failure** (tests `/desktop` sans build desktop). **Correctif qualifié appliqué** : étape build desktop ajoutée à mother-ai-lab.yml avant les tests.

## LOT 5 — Métadonnées de build (implémenté)
- `scripts/build-info.mjs` appelé par `npm run build` → `dist/build-info.json` (version, SHA complet, date, canal BUILD_CHANNEL, dirty) ; exposé dans `/healthz` (`build`). Vérifié localement : SHA e25be9c…, channel development. Instances : 3230 = SHA inconnu (install non-Git, non attribué artificiellement), 3250 = recette canonique, IONOS = 922c1f2 (non vérifiable).

## LOT 6 — Branches/worktrees
- 16 branches restantes listées en MES-01 ; manifeste de retrait = celles avec PR traitées (#4-#8) + docs historiques ; worktrees : 3 (principal, drestore, n06a-convergence) à conserver tant que branches référencées. 22 entrées utilisateur préservées. Aucune suppression.

## Blocages
Échec CI Mother AI Lab en cours de correction (build desktop ajouté, à re-vérifier au prochain run) ; PR #3/#4/#7 décisions opérateur ; SHA prod 3230 inconnu ; protections à activer sur validation.
