# Conversation et appels d'outils

## Pipeline

1. Vérifier fournisseur local, modèle et message ; isoler les modes musicaux.
2. Charger l'historique autorisé, vérifier la révision, réserver le nœud si catalogue configuré.
3. Déterminer le profil conversationnel, appliquer la carte d'identité Mother.
4. Si autorisé et pertinent, rechercher notes et souvenirs.
5. Sélectionner les schémas d'outils éligibles.
6. Appeler Ollama, traiter les tours d'outils et agréger le texte.
7. Persister la réponse finale et les sources, publier les métriques et libérer le verrou/nœud.

## Profils

| Profil | Contexte | Notes/mémoire | Outils |
|---|---|---|---|
| Salutation / présence exacte, réflexion non forcée | 2048 tokens, dernier message seul, sortie max 128 | non | aucun |
| Normal | 8192, ou 4096 pour 0.8B | selon réglages | sélection par domaine |
| Identité (question reconnue, tour isolé) | carte versionnée | non | aucun |
| Musical compose/music-chat | contexte musical isolé, modèle explicite | non | aucun |

Exemples reconnus : « bonjour », « tu vie », « tu vis », « tu es en vie », « bonjour Mother ». Une salutation dans un historique pollué n'injecte pas le passé dans le prompt mais est conservée dans la conversation. La réflexion explicite prévaut sur le mode rapide. Les heuristiques ne sont pas un classificateur sémantique exhaustif ; les demandes mixtes reconnues conservent le catalogue autorisé.

Température normalisée 0–1, sortie ordinaire 128–8192 tokens, 3 minutes pour la boucle d'inférence après préparation. Au plus cinq tours d'outils et quatre appels par tour. Aucun outil non sélectionné ne doit s'exécuter. Ollama keep_alive 30m. Le choix manuel d'un modèle n'est pas remplacé silencieusement.

## Compatibilité

Le modèle personnalisé mother-qwen3-8b-ablit-q4km:latest a refusé les outils. Le serveur tente une seule fois sans outils, seulement sur erreur HTTP explicite de compatibilité et avant toute exécution d'outil. Il demande au modèle de signaler ses limites, pas de simuler un résultat. L'interface affiche MCP indisponible. Ce mécanisme n'est pas une détection proactive universelle de capacités.

Les modèles dont le nom contient ablit sont mis en tampon avant publication ; les blocs think sont filtrés, ainsi que le préfixe avant une fermeture orpheline détectée. Cela ne garantit pas de reconnaître un raisonnement sans aucun marqueur. L'UI nettoie également les réponses finales et historiques à l'affichage. Le rendu Markdown est volontairement inerte : titres, gras, italique, listes, code ; pas de HTML actif, transclusion ni exécution de plugin. Les tableaux Markdown et liens riches ne sont pas un contrat de cette version.

## Outils natifs et MCP

Le chat Ollama utilise des appels de fonctions natifs ; le serveur stdio Mother expose un sous-ensemble séparé selon MCP. Le registre QuantCore est partagé entre les deux. Ce n'est pas encore un client universel découvrant n'importe quel serveur MCP tiers.

- Notes : vault_search, inbox_save, music_draft ; mémoire : memory_search, memory_propose.
- Workspace : list_files, read_file, search_files, workspace_stats, write_file. Attention : write_file peut créer/remplacer du texte dans le workspace sous les permissions du processus ; ne pas assimiler tout Mother à un système lecture seule.
- Utilitaires : calc, get_datetime, system_info ; web_search et web_fetch lisent le web public et peuvent transmettre les requêtes à l'extérieur.
- QuantCore : mother_trading_status/logs et registre quant-tools si MOTHER_QUANT_ENABLED=1. Lecture seule, aucune commande d'ordre.
- Engineering : engineering_git, engineering_services, engineering_network, host_resources, ollama_runtime. Arguments vides ; commandes fixes, durées et sorties bornées.

Le serveur MCP stdio mother-local version 0.1.0 annonce protocolVersion 2024-11-05, tools/list et tools/call. Il expose system_info, rag_search et les outils QuantCore activés. Construire dist avant son lancement. Ne jamais confondre ce serveur avec une autorisation d'exécuter du shell arbitraire.
