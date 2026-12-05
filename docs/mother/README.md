# MOTHER — référence de production RC4

**Reprise et clôture du 28 novembre : [lire en premier REPRISE-2026-11-29.md](REPRISE-2026-11-29.md).** Mother gel fonctionnel, veille RSS V1 installée, Sonic prochain chantier. Trois PR de consolidation fusionnées sur integration/obsidian-local-rc4 ; develop/main inchangées. Aucune promotion de production.

**Date : 27 novembre 2026.** Branche develop, référence logicielle `72ae8d792bbebb514ee7010339f5778209c82e23`. L'utilisateur confirme que le terminal fonctionne correctement après les réparations. Ce retour valide l'usage constaté, pas l'intégralité des scénarios de recette : aucun journal de tests de cette livraison n'est annexé. Cette documentation ne modifie aucun exécutable.

## Référence transversale — 28 novembre 2026

Les documents suivants décrivent la cible validée et l'état de qualification plus récent. La référence 1.15.0 ci-dessous reste historique ; les anciennes propositions de fournisseurs externes ne constituent plus la cible.

- [Étude globale](ETUDE-GLOBALE-2026-11-28.md)
- [Contrats des modules](CONTRATS-MODULES.md)
- [État de qualification](ETAT-QUALIFICATION-2026-11-28.md)
- [Plan de livraison](PLAN-LIVRAISON-2026-11-28.md)
- [Politique IA locale](../../components/super-ia/docs/LOCAL-INFERENCE.md)

## Dernière qualification — 28 novembre 2026

Production migrée sur le candidat `c96f42a` (264/264 tests locaux), Mother Link RC4 natif sur Linux et Windows, deux GPU accessibles, inférences réelles sur les deux nœuds, résidence simultanée et premier scénario automatique validé. Coffre Google Drive unique, bridge hybride préservant Sonic Native V4. Qualification partielle : mémoire, RAG, réponse automatique, arrêt propre, sécurité et démarrage autonome restent ouverts. Voir [état consolidé](ETAT-QUALIFICATION-2026-11-28.md), [journal d'intégration](INTEGRATION-OBSIDIAN-RC4.md), [exploitation RC4](EXPLOITATION-RC4.md) et [plan de livraison](PLAN-LIVRAISON-2026-11-28.md).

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

## Livraison serveur réussie — 27 novembre 2026

Référence de code : `42a1409b79c6b8f8b5e3df9873ea344240487d83`. Journal opérateur : compilation TypeScript réussie, 115 tests JavaScript (113 réussis, 0 échec, 2 ignorés), 4 tests Python réussis. Les quatre sondes nodes/metrics privées et LAN passent. Les erreurs curl 7 et 28 transitoires au démarrage n'ont pas bloqué la livraison. Installation du bridge confirmée par le script, sauvegarde créée, Docker inchangé. La synchronisation Drive et la réactivation effective du plugin sur chaque client restent à vérifier.

Inventaire post-déploiement : Pop!_OS en ligne, configuré, sept modèles autorisés, aucun modèle chargé à cet instant ; Windows hors ligne et non configuré. Routeur local, mode automatique annoncé disponible, RAG lexical, budget documentaire 5000 ms, quantTools=0 (registre QuantCore supplémentaire non activé), métriques sans échantillon depuis redémarrage. Ces valeurs sont une observation datée, pas un état permanent. Aucun benchmark GPU ni nouvelle recette manuelle complète après cette installation n'est fourni.
