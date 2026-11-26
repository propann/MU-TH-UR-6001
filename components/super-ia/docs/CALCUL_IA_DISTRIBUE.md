# Calcul IA distribué — pilote et continuité réseau
Date : 2026-11-24. Deux nœuds : Pop!_OS serveur, Windows interactif (16 Go annoncés). Aucun service modifié. Aucun appel IA payant. Le routeur est un module pur, non raccordé au serveur.

## Politique de calcul
Une tâche par nœud au départ ; réserve disponible 4096 Mio poste interactif, 2048 Mio serveur. Inventaire valable 30 secondes. Modèle validé, runtime et rôle compatibles ; empreinte identique pour embeddings. Score privilégiant le modèle résident. Sans candidat, erreur locale explicite, jamais de fallback cloud. Les estimations RAM/VRAM représentent la consommation additionnelle mesurée, cache compris. localVerified doit provenir d'un futur adaptateur authentifié : le booléen n'est pas une preuve réseau. Pas de découverte réseau automatique, aucun endpoint fourni par un prompt.

## Continuité Internet : exigence impérative
Ne modifier ni adresse IP, DHCP, passerelle par défaut, DNS, routes, NAT, VPN, interfaces, Wi-Fi, proxy système ni règles pare-feu existantes pendant le pilote. Pas de coupure Internet globale pour démontrer local-only. L'accès Internet des deux postes doit rester disponible, y compris les mises à jour, Git, synchronisation Drive et navigation. Local-only est une politique applicative IA, pas une isolation réseau de toute la machine.

Ollama et ComfyUI sur loopback. Pour accéder à un Ollama Windows depuis Pop!_OS, privilégier un tunnel SSH local authentifié, avec clé d'hôte vérifiée, bind 127.0.0.1, port distinct et aucun routage de sous-réseau. Exemple à adapter seulement si SSH Windows existe déjà : ssh -N -o ExitOnForwardFailure=yes -L 127.0.0.1:11435:127.0.0.1:11434 utilisateur@IP_WINDOWS . Ne pas activer SSH ou modifier le firewall sans contrôle séparé. Ne pas configurer OLLAMA_HOST=0.0.0.0. Les clients continuent à utiliser le Bridge actuel. Pas de basculement automatique des routes IP.

## Recette réseau avant/après (sur les deux machines)
Relevé Linux : ip -br addr ; ip route show default ; ip route get 1.1.1.1 ; resolvectl status (si disponible) ; getent ahosts example.com ; curl --max-time 10 -I https://example.com ; ss -lnt .
Relevé Windows PowerShell : Get-NetIPConfiguration ; Get-NetRoute -DestinationPrefix '0.0.0.0/0' ; Get-DnsClientServerAddress ; Resolve-DnsName example.com ; Test-NetConnection example.com -Port 443 ; Get-NetTCPConnection -State Listen .
Ces sondes HTTPS/DNS externes sont volontaires, sans données du coffre. Elles ne sont pas des appels IA. Consigner les résultats et l'heure, masquer les adresses/identifiants avant diffusion.
Comparer avant et après : IP/gateway/DNS inchangés, résolution DNS et HTTPS OK, accès Bridge maintenu, flux Ollama local OK, aucun port runtime nouvellement exposé. Une sonde ICMP seule ne prouve pas l'accès Internet. Si le test initial est KO, diagnostiquer avant toute modification. Si échec après activation, arrêter uniquement le pilote/tunnel ajouté ; ne pas redémarrer le réseau ou effacer les règles. Prévoir accès console physique. Aucun changement système autorisé ici.

## Intégration future
Réutiliser registre machines, séparer calcul IA et SSH interactif. Orchestrateur unique Pop!_OS, réservation atomique, file bornée, timeout, annulation, aucun rejeu automatique après début de tâche. RAG central, contexte minimal, même modèle/digest/dimension embeddings. Authentifier Bridge LAN avant extension. Inventorier le matériel réel avant téléchargements. Superviser état, âge, charge, jobs, latence, erreur et digest ; aucun prompt dans logs.
Tester la panne du worker en arrêtant uniquement le pilote de test ; simuler les fournisseurs indisponibles par injection de dépendance ou tests en boucle locale, sans toucher à la connectivité hôte. Une politique egress par processus peut être étudiée dans un environnement isolé après validation, jamais appliquée au poste global.
Les fournisseurs historiques ne sont pas encore tous désactivés ; le module pur ne lance aucun fournisseur. Pas de garantie globale avant audit du chemin d'exécution.
