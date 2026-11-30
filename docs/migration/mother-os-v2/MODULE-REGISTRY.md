# MODULE-REGISTRY — modules déclarés (V05, première extraction)

Registre en mémoire (`src/core/modules/registry.ts`), déclarations dans `core-modules.ts` — aucune implémentation dupliquée.

| Module | Capacités | Permissions | Dépendances |
|---|---|---|---|
| chat | chat-complete (SSE), chat-models | chat | model-router, tool-guard, memory |
| memory | memory-read, memory-propose | memory-read, memory-propose | knowledge-store |
| knowledge-store | vault-read, vault-draft (Inbox, création exclusive) | vault-read, vault-draft | — |
| speech | speech-synth (Piper local) | speech | — |
| trading | trading-read (dry-run) | trading-read | quant-core |
| quant-core | quant-read (rapports uniquement, aucun ordre) | quant-read | — |
| mother-link | link-inspect (mTLS LAN) | link-inspect | — |
| tool-guard | tool-select (sélection intention + refus serveur) | chat | chat |
| model-router | model-select (local vs Link) | chat | mother-link |
| diagnostics | metrics (/api/ai/*) | diagnostics | model-router |
| modules | modules-inventory (/api/modules) | modules-inventory | — |

Évolution prévue (V06+) : registre persistant, états expirables, sondes réelles par module.
