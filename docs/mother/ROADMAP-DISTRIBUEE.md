# Mother — architecture distribuée et feuille de route — 27 novembre 2026

## Vision opérateur
Obsidian est le cockpit commun sur Windows, Pop!_OS fixe et portable Pop!_OS. Mother est l'orchestrateur des deux machines de calcul sur LAN. Les domaines musique (Sonic Lab), informatique/Engineering, IA/Mother, trading/QuantCore et à terme photographie auront chacun une interface/plugin spécialisé, avec API, identité, permissions et registre des capacités communs. Creative Layer transverse : composition, analyse et création visuelle, projets et références, sans mélanger les permissions des domaines. Aucun nouveau plugin imposé ce soir.

## Réel constaté dans le dépôt
Référence Mother documentée 42a1409 : build réussi, 113 tests JS réussis, 2 ignorés, 4 Python réussis, sondes LAN et privées nodes/metrics réussies, installation bridge rapportée. Linux 7 modèles autorisés, Windows hors ligne/non configuré à cette observation ; état actuel à sonder. GPU Windows RTX 4060 Ti 16 Go (mesure antérieure), Linux GPU 8 Go déclaré, référence à confirmer ; VRAM non mutualisée. Serveur Linux API 3210 loopback, entrée LAN 8765 /ia/ ; Ollama Linux 11434, relais Windows prévu 11435 loopback sur Linux. Aucun tunnel confirmé. Catalogue SUPERIA_LOCAL_CHAT_TARGETS {port,model,digest}, 32 entrées max, un bail par port, vérification completion et empreinte. Préférence Windows optionnelle, préférence modèle résident optionnelle MOTHER_RESIDENT_ROUTING=1 ; pas de mesure VRAM libre ni file d'attente. Auto lexical codage/réflexion/général, mode musique exige modèle explicite. API nodes/metrics existantes. Historique central SQLite, coffre Drive, RAG lexical par défaut. Ne pas dupliquer ces services.

## Lots
| Lot | Priorité | Travail | Critère |
|---|---|---|---|
| M0 | P0 | Inventorier Windows/Linux : modèles, digests, GPU/VRAM/RAM, ollama ps, versions, services et réseau | relevés datés sans secrets ni téléchargement |
| M1 | P0 | Raccorder Windows via tunnel SSH authentifié ou relais LAN authentifié choisi après inventaire ; maintenir Ollama loopback | /api/tags et /api/ps via 11435 côté Linux ; aucune exposition publique |
| M2 | P0 | Autoriser modèles par empreinte ; benchmark comparatif par tâche, prompt fixe et répétitions chaud/froid | qualité, taux JSON/tools, TTFT, tok/s, VRAM, RAM, p95 ; aucune suppression avant décision |
| M3 | P1 | Routage capacités par tâche et résidence, disponibilité, charge, budget, latence, file bornée, annulation et repli explicable | deux clients simultanés, panne Windows, saturation, aucune perte de contexte |
| M4 | P1 | Cockpit ressources Obsidian : nœuds, modèle réel, files, métriques, santé, réserves GPU/RAM, maintenance | mêmes capacités depuis 3 postes ; mode dégradé explicite |
| M5 | P1 | Contrat Creative Layer : registre capacités, projets, références, artefacts, permissions par domaine, provenance | musique/IT/Quant existants sans régression ; photo en préparation |
| M6 | P2 | Photo Lab : EXIF, recherche locale, vision, sélection, recettes de retouche non destructrices | original intact, export explicite, données privées locales |
| M7 | P2 | Plugins Obsidian distincts par domaine, SDK/API communs, migration progressive | compatibilité, versionnage, aucun fork de la mémoire/routage |

## Modèles : hypothèses à mesurer
Flash 4B, généraliste 8B, Engineer 7B/14B, raisonnement 14B sur Windows si mémoire suffisante, vision 7B, embeddinggemma pour RAG si utilisé. Les noms exacts et digests seront issus de l'inventaire ; les alias personnalisés et modèles partageant les poids ne sont pas forcément des doublons fonctionnels. Comparer profils modelfile et qualité. Ne supprimer aucun modèle avant vérification des dépendances, plan et accord opérateur. Pas de téléchargement massif. Réserver GPU/RAM aux autres usages ; pas de mutualisation de VRAM ni de bascule cloud implicite.

## Gouvernance
Git pour code/doc ; Drive pour notes et artefacts choisis ; SQLite sur serveur propriétaire (pas de synchronisation concurrente du fichier DB). Secret/token hors Git ; accès LAN authentifié à prévoir, restriction firewall, tunnel et permissions explicites ; aucun accès public ni action trading. Photo et musique privées par défaut. Linux coordinateur proposé car déjà hôte du serveur ; si hors ligne, service indisponible sauf future redondance explicite. Le portable est client par défaut. Pas de modification de services, pare-feu, modèles ni déploiement par ce document.
