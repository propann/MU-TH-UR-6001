# Connexion automatique — SuperIA Bridge 1.12.0

## Défauts corrigés

La version précédente relançait le catalogue au niveau de chaque vue. Envoyer
restait désactivé pendant la connexion ; aucune première question ne pouvait
être mise en attente. Fermer puis rouvrir une même vue pendant une requête
pouvait laisser un verrou de chargement. Une adresse LAN sans préfixe /ia/
construisait des routes qui ne répondaient pas. Le modèle de repli n’était pas
systématiquement mémorisé et plusieurs fenêtres pouvaient relancer séparément.

## Comportement

Un gestionnaire de connexion partagé par le plugin vérifie le catalogue dès le
chargement et lors de l’ouverture du coffre. Il partage une seule requête entre
les fenêtres, garde un cache récent, valide les modèles autorisés et restaure
le dernier modèle. Si celui-ci a disparu, il choisit une référence autorisée,
l’annonce et mémorise le choix. Les adresses LAN usuelles sont normalisées.

Envoyer reste accessible pendant une connexion ou une coupure. La première
question est conservée sans appel de génération tant que le serveur n’est pas
prêt ; une fois connecté, elle part une seule fois. Échap ou Nouveau annule
l’envoi différé. Le texte reste visible et le champ est protégé pendant l’attente.
Une réponse déjà envoyée puis interrompue n’est pas répétée automatiquement :
le texte revient dans la saisie pour éviter de doubler une action déjà reçue.

Les reprises attendent 2, 5, 10, 20 puis 30 secondes entre tentatives, une seule
requête à la fois. Le retour du réseau déclenche un nouvel essai. La fermeture
annule les travaux de la vue ; le plugin libère ses ressources au déchargement.
Réessayer reste une commande facultative des réglages, pas un passage obligé.
Les préférences sont enregistrées dans l’ordre, sans secret ni ancien jeton.

## Vérification

Les 39 tests du bridge passent, dont six scénarios ajoutés : deux fenêtres et
première question unique, serveur démarré plus tard, modèle absent/interdit et
redémarrage, annulation, fermeture/réouverture pendant connexion, événements
réseau concurrents. Les tests de persistance attendent la fin réelle de la
sauvegarde ; les raccourcis souris/clavier restent couverts.

Les tests simulent le bureau et les réponses HTTP. Le parcours Windows réel
reste à confirmer après synchronisation et chargement de la version 1.12.0.
Cette livraison du plugin ne demande pas de redémarrer le serveur Linux.
Les travaux Trading et voix continuent séparément ; les huit échecs antérieurs
du socle complet ne sont pas déclarés corrigés par ce lot.
