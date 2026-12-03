# MOTHER OS — Command Arcade V2 / Network Rescue

Date : 2026-12-03. Base : integration/nostromo-v2-unified.

## ARCADE-01 — Intégration desktop
- Retirer le titre, la description et le panneau Planned redondant autour du jeu ; agrandir l'iframe. Première correction : 8e4bffa.
- Diagnostiquer l'erreur JSON sur les réponses API (healthz accepte déjà OK sur cette branche) ; vérifier la version réellement servie et /api/modules. Conserver les erreurs dans Diagnostics, ne pas masquer les défaillances.
- Vérifier le registre command-arcade, le responsive, le focus clavier et l'absence de scroll en jeu.

## ARCADE-02 — Interface du jeu
- Localiser le moteur réellement servi par /arcade. Conserver la bibliothèque, Arcade, réglages, musique et moteur de jeu.
- Retirer Entraînement, Missions et Logs de la navigation joueur sans détruire leurs données ni leurs fonctionnalités réutilisables.
- HUD compact en haut, session et aide à gauche, aire de combat centrale agrandie, prochaines commandes à droite, saisie et musique en bas. Pas de doublons ni de texte technique parasite.
- Garder commande, catégorie et explication pédagogique sur les cartes qui tombent.

## ARCADE-03 — File NEXT
- Une seule file dans le moteur, consommée par le spawn réel ; affichage non destructif des prochains éléments dans l'ordre exact. Proposer 5 éléments par défaut, réglables de 0 à 5. Réinitialisation cohérente au restart, changement de niveau, catégorie et mode ; pause sans consommation ; aucune modification des règles de score existantes.
- Les commandes sont du texte de jeu, jamais exécutées sur la machine.
- Tester ordre preview/spawn, absence de consommation double, pause, restart, changement de difficulté, clavier et audio.

## ARCADE-04 — Recette
- Build et tests existants ; tests ciblés du moteur et de l'intégration desktop ; recette navigateur aux résolutions 1366x768 et 1920x1080 ; vérifier bibliothèque, réglages, audio, score, combo, précision, vitesse, saisie, collisions et descriptions. Isoler la recette de la production. Documenter résultats et limites avant fusion.

## NETWORK-01 — Nouveau jeu indépendant (nom provisoire Network Rescue)
- Prévoir un module séparé de Command Arcade. Inventorier et réutiliser les composants Entraînement/Missions/Logs pertinents sans les supprimer prématurément.
- Topologie interactive : postes, serveurs, switches, routeurs, liens et états. Scénarios TSSR : adressage, DHCP, DNS, VLAN, routage, services, permissions, diagnostic Linux/Windows/Cisco.
- Terminaux simulés et état réseau déterministe ; actions modifiant cet état uniquement, aucune exécution sur l'hôte. Journaux, indices, objectifs, validation de la réparation par état final, débriefing pédagogique.
- MVP : un poste ne communique plus, diagnostiquer et réparer une configuration IPv4 incorrecte ; tests de réussite, échec, reset et persistance. Étendre ensuite le catalogue de scénarios.
- Pas de développement Network Rescue avant qualification de Command Arcade et validation de son architecture.

## Limites de cette intervention
Le changement Desktop est commité mais non compilé ni testé ici. Le moteur du jeu et la cause effective de l'erreur JSON restent à qualifier. Aucune fusion ni modification de production.
