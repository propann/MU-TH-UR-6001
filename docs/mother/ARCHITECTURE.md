# Architecture

## Flux

```mermaid
flowchart TD
  O[Obsidian Linux / Windows] -->|HTTP LAN 8765 /ia/| P[Passerelle LAN]
  P --> S[SuperIA Web localhost:3210]
  S --> R[Politique conversation / routeur]
  R --> L[Ollama localhost:11434]
  R -. transport opérateur non raccordé .-> W[Ollama Windows via localhost:11435]
  S --> K[SQLite locale / recherche documentaire]
  K --> V[Drive SuperIA-Vault]
  S --> I[Inbox nouveaux brouillons]
  S --> Q[QuantCore lecture seule]
  S --> D[Diagnostics Engineering]
  S --> M[Piper voix]
  C[Client MCP externe] -->|stdio| MCP[mother-mcp.mjs]
  MCP --> K
  MCP --> Q
```

L'interface native SuperIA Bridge est installée dans `.obsidian/plugins/superia-bridge`. Le serveur expose son API complète sur localhost et la passerelle ne publie que les routes prévues. Le serveur LAN actuel est `http://192.168.2.132:8765/ia/` ; adresse privée, non publique. Drive synchronise le coffre et le plugin, pas les processus, poids des modèles ni la base de conversation. Git versionne les sources. Les clients ne doivent pas modifier les fichiers du plugin pendant leur synchronisation.

## Carte du code (relative à components/super-ia)

| Fichier | Responsabilité |
|---|---|
| src/web/server.ts | API, orchestrateur chat, outils, SSE, historique |
| src/web/chat-policy.ts | Détection salutations, budget de contexte, sélection outils |
| src/web/mother-router.ts | Candidats Auto, budget documentaire |
| src/web/mother-identity.ts | Identité versionnée, distincte de l'état réel |
| src/web/chat-node-pool.ts | Catalogue opérateur, réservation par port, validation modèle |
| src/providers/local-ollama.ts | Transport loopback, inventaire, vérification empreinte/capacité |
| src/web/ollama-stream.ts | NDJSON, séparation raisonnement, agrégation |
| src/web/knowledge-store.ts | SQLite, mémoire, historique, recherche |
| src/web/markdown-index.ts | Index FTS5 de corpus Markdown délimité |
| src/web/quant-tools.ts | Schémas et adaptateur QuantCore partagés |
| src/web/mother-diagnostics.ts | Diagnostics bornés |
| src/web/mother-metrics.ts | 100 échantillons récents en mémoire processus |
| scripts/mother-mcp.mjs | Serveur MCP stdio indépendant |
| integrations/obsidian/superia-bridge/main.js | UI, transport SSE, préférences et rendu local |
| scripts/installer-panneau-obsidian.mjs | Installation contrôlée des trois fichiers plugin |

## API de référence

GET /api/chat/models ; POST /api/chat (stream=1 pour SSE) ; GET /api/ai/nodes ; GET /api/ai/metrics ; GET/POST /api/conversations ; GET /api/conversations/item?id=… ; POST /api/vault/draft. Sur le LAN préfixer les routes publiées par /ia/. Ne pas supposer que toute route locale est accessible sur la passerelle. Les routes de mémoire, voix et trading sont détaillées dans les guides du composant.

Les événements SSE incluent status, thinking (activité uniquement), delta, reset, sources, tool, conversation, truncated, error et done. Un reset invalide le texte provisoire du tour d'outil. Un flux interrompu sans done est un échec. La réponse finale porte le modèle réel, le nœud et l'indicateur de repli sans outils. Le client conserve la question en cas d'erreur.

## Règle d'architecture IA — aucune IA sur IONOS (2026-12-03, non négociable)

IONOS héberge exclusivement : applications Web, API, authentification, documents/Memory, stockage, orchestration, routage, files de tâches, sauvegardes. **Aucun** Ollama, modèle de langage, moteur d'embeddings, de vision, de génération d'images ou audio IA sur IONOS, et aucun basculement automatique vers une API IA externe. Toutes les inférences sont exécutées sur les machines personnelles (Alpha, Beta, Gamma) via Mother Link (mTLS, port 8766) ; Ollama reste strictement en loopback (127.0.0.1:11434) sur chaque machine. Si aucun moteur local autorisé n'est disponible, l'interface affiche clairement l'indisponibilité — aucune substitution silencieuse.
