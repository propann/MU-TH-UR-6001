# Mother Link — ADR et plan de migration (28 novembre 2026)

## Constat réel
Le relais SSH inverse de Windows vers 11435 a fonctionné, y compris en inférence parallèle avec Linux. Le processus sshd résiduel a ensuite gardé le port ouvert sans réponse HTTP ; le planificateur Windows affichait Running alors que le nœud était indisponible. Le pool actuel est limité aux ports 11434/11435 et aux noms pop-os/windows. Le redémarrage du relais a rétabli le catalogue et permis de reprendre le benchmark. La persistance n'est pas qualifiée.

## Décision proposée
Agent Go autonome par machine, communication HTTPS directe sur LAN avec TLS mutuel (CA privée, certificat de serveur avec SAN, certificat client du coordinateur). Pas de service cloud, pas d'exposition directe d'Ollama. Le coordinateur Linux conserve Obsidian, mémoire et routage. Pas de calcul distribué d'un seul modèle ni d'addition de VRAM.

Le prototype expose seulement GET /healthz, GET /api/tags, GET /api/ps, POST /api/show et POST /api/chat ou /api/generate. Les modèles sont explicitement autorisés par nom et digest sur le nœud ; vérification de digest avant inférence. Aucun pull, push, delete, create, shell ou accès fichiers. Une inférence simultanée maximum par agent. Le client ne choisit jamais l'URL de l'amont. Le moteur reste en boucle locale. Le service doit refuser les requêtes sans certificat client valide. Le pare-feu doit limiter le port agent au coordinateur. Ne pas partager les clés privées dans Git, Drive ou Obsidian.

## Étapes et critères
- L0 : prototype isolé, tests de routes, autorisation, streaming, annulation et refus de requêtes non authentifiées ; compilation Linux/Windows/ARM64.
- L1 : service Windows natif et unit systemd ; installation/désinstallation explicites et réversibles, journal système, démarrage indépendant de session, démarrage Ollama vérifié. Certificats propres à chaque machine, rotation/révocation documentées.
- L2 : registre de nœuds par ID stable, URL et identité TLS validées par opérateur, inventaire de capacités et digests, heartbeat, disponibilité moteur séparée de disponibilité agent ; expiration des états.
- L3 : intégration Mother : remplacer les ports fixes par les nœuds du registre, lease par nœud, annulation, streaming, fallback borné uniquement avant première sortie et sans répéter d'effet ; tests de compatibilité avec mode musical.
- L4 : cockpit Obsidian et onboarding : approbation explicite, inventaire CPU/RAM/GPU/VRAM, charge, modèles résidents, file d'attente bornée. Aucun auto-enrôlement de nœud découvert.
- L5 : recette physique : Windows sans terminal, logoff/reboot, coupure Wi-Fi et reprise, arrêt Ollama/reprise, cert invalide/refus, troisième machine, deux GPU en parallèle, migration et retour arrière.

## Migration
Branche feat/mother-link issue de develop, séparée de Sonic Lab et de feat/mother-tool-guard. Aucun changement de production. Maintenir le tunnel existant tant que le nouveau transport n'a pas passé la recette ; ne le désactiver qu'après validation humaine. Pas de redémarrage sshd global. Le prototype n'est ni un service installé ni un registre intégré.
