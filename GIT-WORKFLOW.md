# Git workflow — Mother Engineering Standard

## Référence active proposée pour P1

- main : versions stables, protégées, promotion explicite uniquement.
- develop : intégration qualifiée, base des missions après validation de la convergence.
- integration/nostromo-v2-unified : référence historique à conserver jusqu'à validation de son archivage.
- Branches de mission courtes, autorisées par l'opérateur. Aucun chevauchement de fichiers entre missions.

## Cycle obligatoire

1. Vérifier état local, refs distantes, SHA et périmètre réservé.
2. Préserver les travaux existants ; utiliser un worktree isolé si nécessaire.
3. Éditer uniquement le périmètre autorisé ; commits atomiques Conventional Commits.
4. Exécuter git diff --check, tests ciblés, build et contrôles de sécurité.
5. Intégrer via PR revue, CI verte et qualification réelle adaptée.
6. Identifier le SHA exécuté et documenter limites, rollback et résultats.
7. Archiver les branches intégrées après preuve Git et validation opérateur.

Aucun force-push, aucune suppression distante sans validation. Sauvegarde Git vérifiée avant consolidation. Les profils matériels sont des configurations, non des branches permanentes. Les données privées restent hors Git. Les règles P0 priment sur toute publication.

Voir AGENTS.md et RELEASE-POLICY.md.

## Discipline multimachine — décision opérateur du 5 décembre 2026

GitHub est la référence commune du développement. Chaque machine inventorie ses clones, worktrees, changements suivis et non suivis, commits locaux et branches non poussées. Avant mission : fetch et identification du SHA de base ; après chaque lot cohérent : commit et push sur une branche de mission autorisée, après contrôle P0. Aucun travail utile ne doit rester uniquement local. Ne jamais utiliser git add -A sans revue, force-push, reset destructif ou suppression de branche sans autorisation. Les conflits et travaux non publiables sont signalés ; ils restent dans une sauvegarde privée jusqu'à résolution. Ne jamais pousser clés, données personnelles, coffres, bases runtime, modèles, captures privées ou historiques financiers. En cas de dépôt public, appliquer les règles P0 avant tout push. Les branches protégées restent soumises à revue et qualification. Chaque rapport indique machine, SHA, branche, état du push, tests et reste local éventuel (sans contenu sensible).
