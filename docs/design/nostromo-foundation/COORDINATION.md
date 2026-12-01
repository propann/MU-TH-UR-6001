# Coordination des agents et points de contrôle

PC fixe : audit processus, consolidation installation, page d'entrée, composants partagés, design tokens, vectoriel, Presence/Voice, publication des travaux créatifs déjà réalisés. ThinkPad : sécurité Cloud/Link, identités, télémétrie, événements, Memory UX, convergence distante, prototype stockage. Les deux : documenter, commiter par lots, publier, tests et revue humaine.

## Checkpoints historiques rapportés (à vérifier)
Workstation 7d1288c (390 tests) ; Darkroom e56ee95 (397 tests, 719 documents, 235 -> 3 liens non résolus selon rapport) ; Cloud FIX-CLOUD-01 7694968 (356 tests locaux, premier accès HTML distant signalé, affichage à qualifier). Ne pas considérer les chiffres comme l'état actuel ni les tests locaux comme preuve distante. Récupérer les derniers SHA et rapports. Vérifier Creative Lab et Memory UX avant de reprendre.

## Séquencement
P0 sécurité et inventaire non destructif ; P1 contrats communs et Command Deck/Document First ; P2 prototypes Presence/Voice et tâche distribuée synthétique ; P3 convergence et stockage synthétique ; P4 comparaison moteurs. Le PC fixe publie les tokens/composants avant intégration ThinkPad ; ThinkPad publie les contrats événements/télémétrie avant câblage Vector. Ne pas modifier simultanément AppShell ou contrats sans accord ; cherry-pick ciblé et qualification. Aucune fusion automatique main/develop, aucun force push. Les branches documentaires ne doivent pas déclencher de déploiement.

## Définition de terminé
SHA exact, fichiers modifiés, version installée, tests techniques, recette Chromium réelle, captures expurgées, métriques, limites, sécurité négative (refus), sauvegarde/rollback. États : prévu, développé, testé localement, installé, qualifié distant. Ne pas confondre. Ne jamais inventer la télémétrie. Préserver données, coffre, volumes et anciens services nécessaires. Pas de trading, transfert de données sensibles ou ouverture de ports non autorisés.

## Livrables communs
Intégrer le référentiel dans AGENTS.md via commit coordonné ; compléter DESIGN-TOKENS, COMPONENT-INVENTORY, INTERACTION-PATTERNS, KEYBOARD-SHORTCUTS, ACCESSIBILITY, SECURITY-UX, USABILITY-TESTS. Utiliser l'arborescence existante plutôt que dupliquer les docs. Documenter avances et anomalies dans STATUS, roadmap, changelog et rapports des missions. Ce dossier reste la référence commune ; toute évolution ultérieure doit être tracée.
