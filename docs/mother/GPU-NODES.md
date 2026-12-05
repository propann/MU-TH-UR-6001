# Nœuds de calcul

## Inventaire constaté / déclaré

| Hôte | Matériel | État de preuve |
|---|---|---|
| Pop!_OS | Xeon E5-2690 v3, 12 cœurs/24 threads, 16 Go RAM, GPU 8 Go VRAM | déclaré ; référence GPU et accélération Ollama à vérifier |
| Windows | RTX 4060 Ti, 16380 MiB VRAM, pilote 621.14 | nvidia-smi fourni le 27/11/2026 11:24 |
| Windows | 1655 MiB occupés, 14725 MiB libres, 55 °C, 16 W | mesure instantanée, non benchmark |
| Windows | Ollama refusait la connexion localhost:11434 | constat à cette heure, raccordement non confirmé |

24 Go annoncés au total ne constituent pas une VRAM unifiée. Les deux machines exécutent des inférences indépendantes ; aucun découpage de modèle entre GPU n'est implémenté. Réserver les ressources Linux à Obsidian, RAG et services ; ne pas dépasser deux workers de calcul quantitatif selon la consigne opérateur.

## Transport

Pop!_OS utilise localhost:11434. Le port 11435 sur Pop!_OS représente le relais vers Windows. Aucun tunnel ni service Windows distant n'est installé par le code. En attendant le raccordement approuvé, garder Windows Ollama sur localhost. Ne pas exposer 0.0.0.0 ni ouvrir le pare-feu en grand.

Catalogue opérateur SUPERIA_LOCAL_CHAT_TARGETS : tableau JSON de 1–32 entrées {port,model,digest}. Ports 11434 ou 11435, nom exact, empreinte SHA256 issue de /api/tags, modèles cloud exclus. Chaque acquisition vérifie modèle/empreinte et capacité completion. Un seul bail par port dans le processus. Un modèle présent sur les deux nœuds peut se replier vers l'autre si disponible. MOTHER_PREFER_WINDOWS_GPU=1 inverse l'ordre des ports ; ce n'est pas un ordonnanceur mesurant la VRAM libre. Le pool ne verrouille pas les autres processus Ollama.

Auto avec catalogue : programmation (qwen2.5-coder:14b, engineer-qwen2.5-coder-7b-q4km:latest, qwen3:8b) ; réflexion approfondie (qwen3:14b, qwen3:8b) ; sinon qwen3:8b. Seuls les noms présents dans le catalogue sont retenus. Hors catalogue, Auto utilise qwen3:8b local. Les profils Flash, Eye, Composer et Quant n'impliquent pas l'installation de modèles supplémentaires.

## Vérification Windows

PowerShell, première fenêtre :
```powershell
$env:OLLAMA_HOST = "127.0.0.1:11434"
$env:OLLAMA_NUM_PARALLEL = "1"
$env:OLLAMA_MAX_LOADED_MODELS = "1"
ollama serve
```
Deuxième fenêtre :
```powershell
ollama list
ollama ps
nvidia-smi
```
Tester uniquement un modèle déjà installé ; ollama run peut télécharger un modèle absent. Vérifier PROCESSOR dans ollama ps pendant que le modèle est chargé. Sur Linux : lspci, nvidia-smi si NVIDIA, ollama ps. Depuis la racine Git sur Pop!_OS, muthur bench inventorie les ports ; muthur bench NOM_EXACT lance un test séquentiel sur chaque port où le modèle existe. Ne pas lancer pendant une conversation ou un calcul lourd : le benchmark contourne le pool du chat.

Candidats futurs : 8B Q4 sur Linux et 14B Q4 sur Windows, à mesurer avec le contexte réel. Aucun résultat de débit ni de compatibilité MCP GPU n'est encore annexé.
