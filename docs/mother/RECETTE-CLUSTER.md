# Recette groupée et raccordement Windows — préparation 27 novembre 2026

## Pendant la visioconférence
Aucune modification de réseau, pare-feu, IP, service Windows, relais, tunnel ou configuration du serveur. Aucun benchmark ni redémarrage. Le code est préparé dans Git uniquement. Télécharger des poids après la réunion si la bande passante est sollicitée. Ne pas lancer d'inférence GPU pendant la visio.

## Après la visioconférence
1. Sur Windows, démarrer Ollama sur localhost si nécessaire et relever ollama list, ollama ps, nvidia-smi. Sur Linux relever GPU, RAM, ollama ps. Vérifier espace disque avant téléchargement. Candidats qwen3:8b, qwen3:14b, qwen2.5-coder:14b, qwen2.5vl:7b ; vérifier existence des tags dans Ollama avant pull. La vision dans le chat n'est pas encore implémentée comme entrée image.
2. Sur Linux, fermer les conversations puis git pull --ff-only origin develop ; muthur check. muthur ai-qualify inspecte les métadonnées des capacités sans génération. Le champ toolsDeclared n'est pas une preuve d'exécution.
3. Choisir explicitement le transport Windows : aucun changement réseau prévu automatiquement. Le port 11435 sur Pop!_OS doit rester loopback. Préférer un transport authentifié et borné si accepté ; si liaison LAN directe, limiter à l'IP de Pop!_OS, ne jamais publier Ollama à Internet. Ne pas modifier passerelle, DNS, adresse du poste, ni règles générales du pare-feu. Sans transport validé, rester en mode local.
4. Une fois le relais 11435 opérationnel, muthur ai-catalog --windows puis muthur ai-qualify --windows. Examiner catalogue et capacités. muthur ai-cluster enable-dual installe le catalogue explicite après validation ; conserve qwen3:8b Linux comme secours et préférence Linux par défaut. Ne pas l'exécuter tant que le relais n'est pas validé. muthur ai-cluster status ; muthur ai-cluster disable revient au routage local. Le script ne modifie aucun paramètre réseau ni conteneur.
5. Tests groupés : muthur ai-release si code ou UI à livrer ; vérifier les routes LAN, tester présence, historique, Markdown, voix, mémoire, outils QuantCore, Engineering, modèle incompatible, mode Auto, puis benchmarks séquentiels (muthur bench NOM_EXACT) hors calcul. Tester repli Linux en arrêtant uniquement le relais dédié après une conversation terminée, sans toucher au réseau général. Consigner résultats dans RECETTE.md. Le script de catalogue redémarre seulement Mother ; ne pas le lancer pendant une conversation.
6. Rester prudent : le routeur actuel réserve un nœud par port et choisit selon catalogue, pas selon VRAM libre. Les tests de capacité et de charge réels restent nécessaires avant politique dynamique. Les 9 outils QuantCore déclarés sont actifs ; validation des appels de bout en bout reste à faire.

## Commandes Windows (après réunion, optionnelles)
```powershell
ollama list
ollama pull qwen3:8b
ollama pull qwen3:14b
ollama pull qwen2.5-coder:14b
# option vision future
ollama pull qwen2.5vl:7b
```
Ne pas retélécharger les modèles déjà présents. Pas de modification OLLAMA_HOST ici. Aucun téléchargement automatique par Mother.
