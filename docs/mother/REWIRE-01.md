# REWIRE-01 — Recâblage global Mother (2026-12-02, feat/mother-service-rewire)

Base : `integration/nostromo-v2-unified` @ c822745. Branche : `feat/mother-service-rewire`.
**Livrable documentaire uniquement** : aucun service actif modifié, aucun fichier Cloud (ChatGPT)
touché, aucun nouveau module, aucune modification de production. Sources : cartographie
read-only de `components/super-ia`, `components/mother-link`, architecture distribuée,
`docs/mother/COORDINATION-ACTIVE.md` (2026-12-02), NETWORK-10B, NETWORK-11 @ e232396.

## LOT 1 — Cartographie (synthèse)

### 1.1 Machines
| Machine | Rôle | Services/ports clés |
|---|---|---|
| **Alpha** (PC fixe, node-001, tailnet 100.67.97.17) | orchestration, IA locale, mémoire | core 3210 (loopback) / 3230 (permanent) / 3220 (recette), gateway 3240, Caddy 8443, Serve 443 tailnet-only, Ollama 11434 loopback, LAN Obsidian 8765, Mother Link mTLS 8767, Quant 8766/8787/8790 |
| **Beta** (ThinkPad, 100.72.170.51) | poste de travail | Mother V2 3230 localOnly, Ollama 11434 loopback, client |
| **Gamma** (Windows RTX) | accélérateur GPU (réservé) | Ollama 11434 + Mother Link 8766 |
| **Cloud** (IONOS web-01, 100.95.193.27, duckdns) | gateway HTTPS public unique | Traefik 443 public, Coolify 8000, mother-gateway Caddy 8443 (127.0.0.1), mother-core 3230 jamais publié |

### 1.2 Modules SuperIA (contrat V05 existant)
Core actifs : chat, memory, knowledge-store, speech, trading, quant-core, mother-link,
tool-guard, model-router, diagnostics, modules. Planifiés V07+ : mother-desktop, mother-memory,
mother-watch, mother-connect, asset-store, photo-lab, darkroom, creative-lab, sonic, reading.
Un seul binaire `server.ts` sert toutes les routes ; 90 suites de tests `node --test`.

### 1.3 Connexions obsolètes / à risque identifiées
1. Entrée LAN `0.0.0.0:8765` sans auth applicative forte (Bearer seul) — bridge Obsidian en transition.
2. IP LAN hardcodées : `192.168.2.132:8765` (plugin Obsidian), `192.168.2.132:8766` + tunnel `127.0.0.1:18766` (plugin quant-trading).
3. Localhost implicites incohérents : Quant `127.0.0.1:8787` vs `QUANT_CORE_URL` défaut `127.0.0.1:3000/quant` ; image `127.0.0.1:8188` ; UI Settings affiche 3210 en dur.
4. Presets SSH `192.168.1.50/100` (hors sous-réseau actuel 192.168.2.0/24).
5. Relais SSH 11435 vers Gamma : secours non qualifié, ne pas compter comme nœud.
6. Coolify UI :8000 exposé sur l'IP publique (risque résiduel, restriction en attente validation).
7. Doublon de processus historique (ancienne instance 3220 vivante sans port).

## LOT 2 — Contrat de service (réutilise les registres existants, aucun doublon)

Composer les trois contrats existants — **ne pas créer de second registre** :

| Champ cible | Source existante | Fichier |
|---|---|---|
| `serviceId` | `ModuleDescriptor.id` | `components/super-ia/src/core/modules/types.ts` |
| `nodeId` | `MachineDescriptor.id` (mTLS) / `enrolledNode.ID` (Go) | `src/link/capabilities.ts`, `components/mother-link/registry.go` |
| `endpoint` | `enrolledNode.URL` / `LinkTarget.url` (HTTPS mTLS, jamais depuis le navigateur) | `mother-link/registry.go`, `src/web/mother-link.ts` |
| `permissions` | `ModuleDescriptor.permissions` (union typée ~28 littéraux) | `core/modules/types.ts` |
| `capabilities` | `ModuleDescriptor.capabilities[]` + `MachineDescriptor.capabilities` | idem + `link/capabilities.ts` |
| `health` | `HealthProbe {ok, detail}` | `core/modules/types.ts` |
| `disponibilité` | `ModuleState` / `MachineState` (online/busy/degraded/offline) + `load` | idem + `link/capabilities.ts` |
| `dépendances` | `ModuleDescriptor.dependencies` (modules) — **à étendre côté machine** | `core/modules/types.ts` |

**Manques à combler (correctifs ciblés, à valider)** : ajouter `endpoint` + `dependencies`
sur le descripteur machine TS V06 (`link/capabilities.ts`) pour joindre `serviceId`+`nodeId` ;
raccorder le registre Go L2 (`mother-link/registry.go`) au registre TS via ce contrat commun.
Aucun nouveau registre concurrent.

## LOT 3 — Routage serveur des services distribués
- **Navigateur** : reste **same-origin** (`/desktop/` servi par le core, tous les `fetch` en
  chemins relatifs `/api/...`) — aucun host/endpoint fourni par le navigateur, aucun secret frontend.
- **Machine → machine** : uniquement via les gateways autorisées — Tailscale (tailnet-only,
  ACL restrictives AUTH-02) et Mother Link mTLS 8766/8767 ; jamais d'appel direct cross-machine.
- **Serveur** : le routage distribué se fait côté core (`model-router`, `mother-link`, registre V06)
  via le contrat LOT 2 ; le navigateur ne choisit jamais la cible.
- Jamais d'exposition directe : Core 3210/3230, Ollama 11434, terminal, commandes de trading.

## LOT 4 — Recâblage prioritaire (ordre)
1. **Engineering Console** (console routes `open/input/stream/close`, `/api/system/overview`)
2. **AI Lab** (`/api/ai/nodes`, `/api/ai/metrics`, model-router)
3. **Chat** (`POST /api/chat` SSE, `/api/chat/models`)
4. **Memory** (`/api/docs/*` V08, `/api/memory`, knowledge-store)
5. **Watch** (`/api/watch/*` V09)
6. Ateliers créatifs (asset-store, photo-lab, darkroom, creative-lab, sonic)
**Quant reste séparé** jusqu'à sa migration vers IONOS (moteur unique, read-only, dry-run).

## LOT 5 — Qualification par service (plan, sans toucher aux services actifs)
Pour chaque service, en recette isolée uniquement :
| Cas | Attendu |
|---|---|
| disponible | 200 + contrat respecté |
| indisponible | erreur explicite (502/503), pas de données fictives |
| auth refusée | 401/403 explicite |
| reconnexion | reprise SSE/session sans doublon |
| erreur | message explicite, journal borné |
| données | aucune donnée fictive (règle AGENTS.md) |

## Matrice des raccordements (cible)
| Service | Nœud d'exécution | Entrée | Transport inter-machines | Auth |
|---|---|---|---|---|
| Engineering Console | Alpha (puis Cloud) | `/desktop` same-origin via gateway | Tailscale tailnet-only | identité Tailscale (privé) / session (public, phase 2) |
| AI Lab | Alpha + Gamma (GPU) | `/api/ai/*` same-origin | Mother Link mTLS 8766/8767 | mTLS + permissions `job:*` |
| Chat | Alpha (inférence locale) | `POST /api/chat` SSE via gateway | Ollama local 11434 ou Link mTLS | gateway Bearer interne |
| Memory | Cloud (cible) puis Alpha | `/api/docs/*` via gateway | Tailscale 443 ACL | gateway cloud (DuckDNS) |
| Watch | Alpha/Beta local | `/api/watch/*` same-origin | aucune (local) | session locale |
| Ateliers créatifs | Alpha local (+ GPU Gamma) | `/api/assets|photos|darkroom|creative-lab` | asset-store local, jobs V06 | permissions asset/photo/darkroom/creative |
| Quant | IONOS (migration future) | jamais exposé | API privée authentifiée Tailscale | read-only/dry-run, audit |

## Correctifs ciblés proposés (à valider, non appliqués)
1. Remplacer `127.0.0.1:3210` en dur dans l'UI Settings par `location.host`.
2. Unifier la config Quant (`8787` vs `3000`) via `QUANT_CORE_URL` documenté.
3. Externaliser les endpoints Obsidian/quant des IP hardcodées vers config/gateway.
4. Corriger les presets SSH `192.168.1.x` → `192.168.2.x`.
5. Restreindre Coolify UI :8000 (loopback/pare-feu) après validation opérateur.
6. Étendre `MachineDescriptor` (endpoint, dependencies) — LOT 2.

## Rollback
Aucune modification de services actifs dans cette mission : rollback = abandon de la branche.
Les correctifs ci-dessus s'appliqueront un par un, chacun avec son propre rollback documenté.
