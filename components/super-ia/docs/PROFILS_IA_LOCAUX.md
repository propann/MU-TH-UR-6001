# Profils IA locaux — poste Pop!_OS

Date : 2026-11-24. Statut : proposition, aucun téléchargement ni changement runtime.
Client Obsidian sur le second ordinateur, serveur SuperIA et Ollama sur Pop!_OS.
Budget API automatique : 0 EUR. Aucun fallback cloud, aucun achat de crédits.
Le nom d'un profil est un rôle et non une preuve de modèle installé.

| Profil | Candidat | Runtime | Validation |
|---|---|---|---|
| MOTHER | Qwen3 8B Abliterated existant | Ollama | Relever tag exact et digest /api/tags, conserver thinking pour les tâches complexes |
| ENGINEER | Qwen2.5-Coder 7B Instruct Abliterated Q4_K_M | Ollama | Comparer au standard sur scripts Bash, PowerShell, Python et TypeScript, compiler et tester |
| EYE | Qwen2.5-VL 7B Instruct Abliterated | Ollama | Vérifier capacité vision /api/show et compatibilité image, tester schémas réseau synthétiques |
| ARTIST | SDXL | ComfyUI local | Workflow text-to-image fixe, 1024x1024, mesurer VRAM et durée |
| MEMORY | embeddinggemma existant ou BGE-M3 | Ollama | Comparer rappel sur corpus français, réindexer si modèle/digest/dimension change |

Sources : https://huggingface.co/bartowski/Qwen2.5-Coder-7B-Instruct-abliterated-GGUF
https://huggingface.co/huihui-ai/Qwen2.5-VL-7B-Instruct-abliterated
https://github.com/Comfy-Org/ComfyUI

## Architecture
Le bridge actuel récupère api/chat/models et envoie provider ollama.
Le serveur filtre les modèles conversationnels ; conserver exclusion des embeddings.
EYE nécessite une entrée image explicitement autorisée et une limite de taille.
ARTIST ne doit pas figurer comme modèle chat Ollama : API ComfyUI distincte,
workflow local prévalidé, file d'attente et sortie image bornée, aucun nœud API cloud.
Les moteurs restent liés à loopback sur Pop!_OS ; accès distant via le bridge
autorisé, authentification et filtrage LAN à valider avant extension.
Ne pas supposer que le GPU du poste est la RTX 4060 Ti : relever matériel réel.

## Inventaire à exécuter sur Pop!_OS (lecture seule)
```bash
ollama list
ollama ps
free -h
df -h
nvidia-smi
curl --fail --silent http://127.0.0.1:11434/api/tags
```
Ne pas publier les journaux privés. Ne pas télécharger automatiquement.
Mesurer chaque modèle à froid et à chaud, contexte 8192 initial, un modèle lourd
à la fois, ne pas interrompre un chat actif pour lancer une image.
Les variantes abliterated ne sont pas une garantie de qualité ; vérifier licence,
provenance, hash, format et capacités. Ne jamais leur accorder davantage de droits.
MCP local : outils en lecture seule par défaut, pas de Codex agent automatique.
Codex via abonnement éventuel reste facultatif, distinct du runtime local.

## Étapes
- [ ] Inventaire matériel et tags réels.
- [ ] Comparaison modèle code standard et variante.
- [ ] Validation vision sur données de laboratoire.
- [ ] ComfyUI isolé, aucun custom node non audité ni API distante.
- [ ] Registre de capacités et interface Obsidian ; pas de fallback silencieux.
- [ ] Test hors ligne et mesure des ressources avant intégration production.
