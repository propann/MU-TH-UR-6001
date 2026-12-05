# Plan de livraison — Obsidian d'abord

**Dernière décision opérateur (clôture du 28 novembre) :** Mother gel fonctionnel, RSS V1 déjà installée, Sonic Native V4 prioritaire, puis QuantCore. Optimisations IA reportées jusqu'aux usages réels. Voir [document de reprise](REPRISE-2026-11-29.md). Les priorités précédentes ci-dessous sont historiques ; les défauts ouverts restent documentés.

## Priorités actuelles après bascule RC4

La production a été migrée par l'opérateur. Aucun nouveau déploiement ou merge automatique n'est autorisé. Le coffre Google Drive existant est unique ; ne pas créer un second coffre. Les étapes historiques ci-dessous sont conservées comme trace, pas comme instructions actuelles.

1. Clore Mother : automatique généraliste, mémoire/historique/Inbox, sécurité réseau, arrêt propre et reboot séquentiel ; qualifier restauration et convergence du bridge hybride. Optimisations RAG, résidence et exposition des outils à tester hors production.
2. Sonic Studio : préserver Native V4, réconcilier la branche et le bridge, tests physiques audio et composition.
3. QuantCore : recherche, CI, lecture seule et dry-run ; pas de commandes financières.
4. RSS : collecte et mémoire, sans dépendance de démarrage imposée.

[État consolidé](ETAT-QUALIFICATION-2026-11-28.md) · [Exploitation RC4](EXPLOITATION-RC4.md)

## Plan historique avant migration

Référence : [étude globale](ETUDE-GLOBALE-2026-11-28.md). Aucun changement de production ni fusion automatique autorisés par ce plan.

| Lot | Branche / périmètre | Critère de sortie |
|---|---|---|
| L1 | feat/mother-link | Suite ciblée et globale rejouées, mTLS et refus des identités non autorisées, pare-feu, boot, inventaire RC4 qualifiés ; retour arrière |
| L2 | feat/superia-local-only | Catalogue actif local uniquement ; pas de réactivation automatique, aucune inférence externe, tests négatifs et migration non destructive ; garder les tests sécurité indépendants |
| L3 | feat/sonic-lab-finition | Recette physique et audio selon roadmap V2, restauration, isolation et contrats ; ne pas perdre le corpus |
| L4 | fix/quant-research-ci | CI recherche, données et résultats vérifiés ; aucune modification du moteur en production |
| L5 | ci/mother-ai-lab | Workflow IA qualifié ; résultats mesurés distincts des tests simulés |
| L6 | Future branche d'intégration | Comparer fichiers communs du bridge, intégrer les candidats qualifiés sans écraser les autres modules ; tests de chaque composant et contrats |
| L7 | Livraison opérateur | Sauvegarde privée vérifiée, instance isolée, migration réversible du service, recette Obsidian réelle Linux/Windows |

## Recette utilisateur finale
- [ ] Chat natif, streaming, annulation et historique ; pas de faux tour sauvegardé.
- [ ] Catalogue, modèle explicite et automatique, deux requêtes sur deux nœuds, panne et retour avant inférence.
- [ ] Sources, RAG, mémoire validée, brouillon Inbox sans écrasement, confidentialité.
- [ ] Piper et sortie audio client.
- [ ] Sonic Lab : trois partitions, transport, STOP, faders, sauvegarde/restauration, écoute physique.
- [ ] Quant : lecture seule, autorisation activée/désactivée, aucune commande financière.
- [ ] RSS indépendant ; aucun démarrage imposé de n8n.
- [ ] Démarrage autonome, reconnexion, contrôle des ports, sauvegarde et retour arrière.
- [ ] Aucune requête d'inférence externe.

## Exploitation et retour arrière
Production observée : superia-web utilisateur, checkout develop ca73a48, ports 3210/8765. Laboratoire séparé 3220, clone release distinct. Conserver le tunnel historique jusqu'à qualification du nouveau chemin ; ne pas compter 11435 comme GPU supplémentaire. Avant bascule, vérifier les chemins effectifs, sauvegarder l'état privé de façon cohérente (SQLite), préserver les paramètres du coffre, Quant et voix, préparer un drop-in réversible. Ne pas afficher les secrets. Retour arrière : restaurer le service précédent et vérifier santé, données et accès Obsidian. Aucun script de bascule n'est exécuté par ce document.

## Discipline de preuve
Chaque lot consigne SHA, machine, commande, résultat, limite et date. Un test simulé n'est pas une recette physique. Une comparaison sans nouveaux échecs n'est pas une suite verte. Un modèle présent n'est pas une preuve de résidence GPU. Le redémarrage du service n'est pas un reboot du poste. Ne pas fusionner ni déployer avant validation opérateur.

## Point de passage après la qualification local-only

- L1 : transport physique qualifié en laboratoire et SuperIA 260/260 à `282a19c`. RC4 natif, boot et tests négatifs physiques restent ouverts.
- L2 : candidat `24c4a37` compilé et 260/260 sur Pop!_OS. Catalogue et interfaces cloud nettoyés ; audit des anciens agents CLI et chemins réseau encore nécessaire. Pas de suppression des clés historiques.
- P0 suivant : terminer l'audit CLI et vérifier les chemins d'inférence ; lancer la recette native RC4 sans toucher la production. Conserver RC2 Linux / RC3 Windows et le tunnel de retour arrière jusqu'à qualification.
- P0 intégration : local-only descend de mother-link ; ne pas fusionner deux fois les mêmes changements. Créer une branche d'intégration depuis les candidats qualifiés, examiner les conflits avec Sonic Lab notamment dans le bridge, garder Quant et AI Lab séparés jusqu'à validation de leurs workflows.
- P0 final : recette Obsidian dans un coffre de test, puis bascule réversible sur accord opérateur. Les lots L3 à L7 ne sont pas déclarés clos.

Commandes de reproduction dans le clone local-only (sans démarrer les services) : `npm ci`, `npm run build`, `npm test` depuis `components/super-ia`. Conserver le SHA exact du code et les journaux de qualification.
