# Décisions et dette technique

## Historique

| Révision | Changement |
|---|---|
| 9a98fe2 | Registre QuantCore commun et instrumentation de latence |
| 3429190 | Politique dialogue rapide et sélection d'outils |
| 408e7b0 | Préférence GPU, benchmark, recherche lexicale |
| 22a8270 | Évolutions Auto, identité, diagnostics et AI Lab présentes dans la référence examinée |
| 6cf98e6 | Présence dans historique pollué, repli outils incompatibles |
| 72ae8d7 | Rendu Markdown inerte, affichage modèle/nœud, bridge 1.15.0 |

Incident observé : « tu vie » déclenchait une réponse QuantCore avec 6 sources en 25 s ; modèle Mother personnalisé refusait tools ; historique affichait du raisonnement et Markdown brut. Corrections décrites dans CONVERSATION.md. Retour utilisateur après réparation : fonctionnement correct. Aucune mesure avant/après comparable, ni journal intégral de validation disponible.

## Règles d'évolution

1. Priorité à l'interface humaine stable dans Obsidian, sans détour navigateur.
2. Ne pas mélanger correction de Mother, tuning stratégie et redéploiement global.
3. Préserver isolation musicale, lecture seule Quant et permissions existantes.
4. Git pour le logiciel ; Drive pour les notes ; SQLite pour historique/mémoire ; aucun secret dans Git.
5. Préférer une livraison groupée testée à une succession de redémarrages.
6. Respecter budget matériel et maximum deux workers Quant ; ce document n'est pas une preuve d'application automatique de cette limite.

## Restant à faire, non bloquant pour la référence

- Raccorder Windows avec transport LAN explicitement choisi et sécurisé ; vérifier GPU Linux.
- Mesurer réellement les modèles 8B/14B, VRAM, latence, qualité et appels de fonctions.
- Détection proactive fiable de capacités tools ; le repli actuel dépend du message d'erreur.
- Routeur tenant compte de la VRAM libre, des modèles chargés et de la contention ; préférence par port actuellement.
- RAG : réduire la lecture/rafraîchissement sans servir de documents périmés ; évaluer qualité lexicale.
- Rendu Markdown tables et liens contrôlés, nettoyage des historiques anciens sans modification destructive.
- Tests intégrés du repli HTTP et de la non-divulgation de raisonnements non balisés.
- Revoir permissions write_file et frontières LAN avant toute ouverture externe.
- Éventuel client MCP tiers avec allowlist et validation ; aucune promesse de compatibilité universelle.

Ne pas transformer ces pistes en fonctionnalités annoncées comme actives. Toute extension doit être mesurée, testée puis documentée.

## Orientation du 27 novembre — Mother distribuée
La [roadmap distribuée](ROADMAP-DISTRIBUEE.md) précise les lots M0–M7 ; Linux coordinateur proposé, Windows et Linux calcul indépendants, portable client. Réutiliser pool, catalogue, métriques et API existants. Aucun retrait de modèle avant inventaire, benchmark et accord.
