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
