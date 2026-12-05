# WORKER-CAPABILITIES — registre des machines et capacités (V06, Phase B)

Date : 2026-11-30. Implémentation : `components/super-ia/src/link/capabilities.ts` + `worker.ts`.

## MachineDescriptor
id (identité vérifiée mTLS), arch, cpuCores, ramMiB, gpus[] (name, vramMiB), storageMiB, models[] (digest vérifié), `capabilities` par type de tâche (`operational` | `planned` — **operational uniquement si réellement disponible**), state (online/busy/degraded/offline), load 0..1, permissions[] (`job:<type>`).

## Sélection
Tri par charge croissante ; filtres : capacité operational, permission, online/busy, VRAM/RAM minimales. Machine inconnue ou non autorisée → jamais sélectionnée (test : refus avec motif).

## Worker
Gestionnaires simulés enregistrés par type ; exécution avec timeout (Promise.race), progression, journal borné ; aucune donnée personnelle réelle en test (entrées = hash fictifs).
