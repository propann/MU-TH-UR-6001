# Interface utilisée — Super IA dans Obsidian

Obsidian est l’application principale. Le panneau SuperIA Bridge fournit une
conversation lisible, le modèle actif et l’état du serveur. Les réponses
arrivent progressivement avec les étapes de préparation, réflexion éventuelle,
outils et rédaction. Une coupure est signalée ; la question est conservée et
la connexion réessaie automatiquement, sans répéter un envoi déjà effectué.

## Commandes visibles

La barre principale contient Réglages, Historique, Trading et Nouveau. Le canal
vocal compact garde l’onde, le volume mémorisé, Écouter et Silence pendant la
lecture. Le champ de message propose Envoyer et l’enregistrement d’un brouillon
dans Inbox. Aucun bouton Copier ou Coller n’est ajouté : sélection à la souris,
menu au clic droit et raccourcis usuels assurent ces actions.

Les réglages s’ouvrent dans une fenêtre indépendante avec trois catégories :

- Conversation : modèle, notes, mémoire, raisonnement éventuel et gestion des souvenirs ;
- Voix : moteur, profil de bord ou naturel, débit et lecture automatique volontaire ;
- Serveur : adresse mémorisée et état de la reprise automatique.

Le suivi Trading affiche santé, mode déclaré et journaux. Il ne commande pas le
moteur. Les RSS se lisent dans rss-dashboard, sans fenêtre RSS supplémentaire
dans le bridge. Copilot et ses skills ne font pas partie de cette interface.

## Synchronisation et installation

Le plugin publié est en version **1.11.2**. Drive transporte ses fichiers et les
notes. Fermer puis rouvrir Obsidian charge une version synchronisée ; les
reconnexions ultérieures ne demandent pas d’action manuelle. Les modèles
restent sur le serveur et doivent être accessibles par le réseau local.

Les captures du panneau se font dans Obsidian. Une capture de l’API privée ou
d’une page d’information ne montre pas cette interface. Le rendu Windows et le
presse-papiers réels restent à vérifier sur l’application ; les tests simulent
les événements du bureau.

L’[ancien plan de cockpit](historique/INTERFACE-COCKPIT.md) est historique.
[Architecture](ARCHITECTURE.md) · [Guide Obsidian](OBSIDIAN.md).
