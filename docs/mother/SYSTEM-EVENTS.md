# SYSTEM-EVENTS — contrat événements Mother (NOSTROMO-02, 2026-12-01)

Types (`contracts.ts`) : `SystemEvent`, `ConnectionEvent`, `SecurityEvent`, `TaskEvent`, `MessageEvent`, `StorageEvent`.

## Séparation stricte

| Couche | Exemples | Qui peut émettre |
|---|---|---|
| **Événement vérifié** (fait système) | ConnectionEvent paired/revoked, TaskEvent done/failed, StorageEvent backup | émetteur authentifié + permission (`event:*`, `security:emit`) |
| **SecurityEvent** | severity info/warning/critical, `origin: "system"` | **uniquement émetteurs authentifiés avec `security:emit` — jamais un LLM** ; `trustLevel` jamais `unverified` (validé, testé) |
| **Texte de modèle** | MessageEvent (`note: "llm-text"`) | le chat ; affiché comme parole de Mother, jamais comme fait système |
| **Registre expressif** (Presence) | standby/nominal/warning… | dérivé d'événements vérifiés côté PC fixe, pas de l'émetteur brut |

## Exigences par événement

Schéma validé · `id` unique (dédup) · origine authentifiée (machineId vérifié) · permission par type · expiration (TTL du sink) · journal d'audit. Un événement expiré ou non authentifié est rejeté, jamais affiché comme actuel.
