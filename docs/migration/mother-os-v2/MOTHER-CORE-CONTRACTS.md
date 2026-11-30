# MOTHER-CORE-CONTRACTS — interfaces TypeScript du noyau modulaire (V05)

Date : 2026-11-30. Branche `feat/mother-v2-core`. Monolithe modulaire (pas de microservices prématurés).

## Interfaces (`components/super-ia/src/core/modules/types.ts`)

| Contrat | Rôle |
|---|---|
| `ModuleDescriptor` | id, version, state (`active\|degraded\|disabled`), capabilities, dependencies, permissions, health() |
| `Capability` | id, description, permissions (union `Permission`) |
| `ModuleRegistry` | `register / get / list / inventory()` — borné (64), sans doublons, validation ID/version |
| `ModuleInventoryEntry` | vue publique sérialisable (jamais de secrets ni chemins absolus) |

## Contrat d'inventaire HTTP

`GET /api/modules` → `{ schemaVersion: 1, generatedAt, modules: ModuleInventoryEntry[] }`
- Loopback 3210 : servi directement. LAN 8765 : route ajoutée à la liste blanche `obsidian-entry`, donc **Bearer obligatoire** (401 sans).
- Interdit : secrets, chemins absolus, infos système sensibles (test de non-régression inclus).

## Principes

- Obsidian = **adaptateur client**, pas dépendance du noyau (le bridge reste, non supprimé).
- SQLite + Markdown conservés. Aucune donnée utilisateur déplacée.
- Routes HTTP séparées de la logique métier via `src/web/routes/*` (première route : `modules.ts`).
- Contrats HTTP/SSE existants préservés ; protections mTLS/SSRF/auth/Tool Guard/local-only intactes.

## Diagramme

```mermaid
flowchart LR
  subgraph Core
    REG[ModuleRegistry] --> INV[/GET /api/modules/]
    SRV[server.ts monolithe] --> REG
    SRV --> RT[web/routes/*]
  end
  OBS[Plugin Obsidian] -->|LAN 8765 + Bearer| ENTRY[obsidian-entry whitelist] --> INV
  COCKpit[Futur cockpit V07] -->|loopback/LAN + Bearer| INV
```
