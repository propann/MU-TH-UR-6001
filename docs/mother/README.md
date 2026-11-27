# MOTHER — référence fonctionnelle 1.15.0

**Date : 27 novembre 2026.** Branche develop, référence logicielle `72ae8d792bbebb514ee7010339f5778209c82e23`. L'utilisateur confirme que le terminal fonctionne correctement après les réparations. Ce retour valide l'usage constaté, pas l'intégralité des scénarios de recette : aucun journal de tests de cette livraison n'est annexé. Cette documentation ne modifie aucun exécutable.

## Sommaire

- [Architecture et responsabilités](ARCHITECTURE.md)
- [Conversation, modèles et outils](CONVERSATION.md)
- [Mémoire et confidentialité](MEMOIRE-RAG.md)
- [Infrastructure GPU et Windows](GPU-NODES.md)
- [Exploitation et dépannage](EXPLOITATION.md)
- [Recette de non-régression](RECETTE.md)
- [Décisions, limites et feuille de route](DECISIONS.md)

## Contrat de stabilité

Obsidian est le cockpit quotidien, pas un lanceur de pages web. Mother est l'assistant généraliste de MU-TH-UR-6001, pas uniquement un chatbot trading. Les modules QuantCore et Sonic Lab demeurent indépendants. Une modification de Mother ne doit pas nécessiter de reconstruire les conteneurs ni de changer les stratégies. Les notes et préférences utilisateur ne sont jamais des fichiers de déploiement.

Les documents de ce dossier décrivent le code de référence et les observations explicitement disponibles. Les documents historiques restent utiles pour comprendre l'évolution mais ne font pas autorité sur le comportement actuel.

## Preuve de validation reçue le 27 novembre 2026

Journal opérateur : 111 tests JavaScript, 109 réussis, 0 échec, 2 ignorés ; 4 tests Python réussis. La compilation a atteint la phase de tests. Après redémarrage, curl 7 puis 28 puis 404 ; le script ai-release ne montre pas de confirmation d’installation du plugin. Audit du code : les routes GET /api/ai/nodes et /api/ai/metrics existaient côté privé mais manquaient dans l’allowlist LAN. Correctif ajouté et test de non-régression ; nouvelle recette nécessaire. Le retour utilisateur positif ne suffit pas à confirmer la version installée du plugin.
