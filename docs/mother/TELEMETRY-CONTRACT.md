# TELEMETRY-CONTRACT — contrat partagé télémétrie (NOSTROMO-02, ThinkPad, 2026-12-01)

Implémentation de référence : `components/super-ia/src/telemetry/contracts.ts` (tests 7/7).
Partagé avec le PC fixe (Nostromo Vector / Command Deck) — ne pas créer de second contrat.

## Base commune (toute mesure/événement)

| Champ | Règle |
|---|---|
| `id` | déduplication (rejeu refusé) |
| `source` | ex. `mother-core@thinkpad` |
| `machineId` | identité cryptographique de l'émetteur (cert mTLS) |
| `timestamp` | ISO 8601, date réelle de la mesure |
| `freshness` | `live` ou `stale` (recalculé : `stale` si > stalenessMs, défaut 60 s) — **une mesure ancienne est explicitement stale, jamais présentée comme actuelle** |
| `trustLevel` | `verified` (mesure locale signée) / `authenticated` (pair mTLS) / `unverified` — un émetteur non authentifié ne peut pas déclarer `verified` |
| `value` + `unit?` | la mesure elle-même |

## Kinds de statut

`MachineStatus` (os, arch, cpu, ram, gpus, stockage, version, gitSha, uptime) ·
`ConnectionStatus` (peerId, state, transport mtls/https-outbound/wireguard, lastHeartbeat, latency, **authenticated ≠ authorized**) ·
`ServiceStatus` (service, up/down/degraded) ·
`CapabilityStatus` (capability, operational/planned/unavailable, concurrency) ·
`TaskStatus` (taskId, capability, queued/running/done/failed/cancelled, workerId, progress) ·
`StorageStatus` (backend, files, bytes, lastScan, readOnly — **jamais de chemin absolu**).

## Règles de sécurité

- Aucun secret, aucune clé, aucun chemin personnel dans la télémétrie.
- Validation stricte à la réception (`validateTelemetry`) : schéma, freshness, trustLevel.
- Sink anti-doublon par `id` avec expiration (`createTelemetrySink`).
- Jamais de faux indicateur : une machine hors ligne s'affiche hors ligne.
