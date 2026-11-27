# Recette intégrée MU-TH-UR
## Périmètre
QuantCore, FreqUI, Mother, Sonic Lab et Obsidian. Aucune modification du bot, de ses stratégies ou des positions pendant cette recette.
## Automatique
Depuis la racine du dépôt : `QUANT_LAN_IP=192.168.2.132 bash components/super-ia/scripts/recette-integration.sh`.
Pré-requis : Node, dépendances SuperIA déjà installées, curl, services existants. Le script compile TypeScript et lance des tests, sans relancer Docker. Les échecs restent visibles et donnent un code retour non nul.
## Recette humaine (Windows puis Linux)
- Vérifier la version du plugin réellement chargé et l'adresse commune du serveur.
- QuantCore : accueil, inventaire, chandeliers, zoom, indicateurs, Composer, comparateur, état des calculs.
- FreqUI : ping puis connexion avec les identifiants existants, état dry-run, positions et historique ; aucune commande de trading.
- Mother : conversation simple, streaming, réponse finale sans balises think, vérification des outils QuantCore si activés.
- Sonic : test audio à faible volume, lecture/arrêt, piste mute/solo, ajout de fragment Strudel, sauvegarde puis réouverture d'un projet de test.
- Vérifier que les modifications d'un projet de test synchronisé apparaissent sur l'autre poste ; éviter les éditions concurrentes.
Les tests DOM simulés ne prouvent pas le rendu Electron ni la sortie audio. Ne déclarer un module validé qu'après observation réelle.
