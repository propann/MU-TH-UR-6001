# DISTRIBUTED-JOBS-CONTRACT — contrat versionné des tâches distribuées (V06)

Date : 2026-11-30. Implémentation : `components/super-ia/src/link/jobs.ts`. Aucun déploiement.

## JobRecord (contrat)
`id` (UUID), `type`, `implemented` (types non implémentés = planned, jamais exécutés), `inputs`/`outputs` déclarés (jamais de secrets), `priority` 0–100, `resources` (minVramMiB/minRamMiB), `timeoutMs` (1 s–1 h), `idempotenceKey`, `state` (queued/running/done/failed/cancelled), `progress` 0–1, `provenance` (requestedBy, at), `log` (borné 200), timestamps.

## Types de tâches
`inference`, `embedding`, `thumbnail`, `raw-develop`, `image-analysis`, `audio-render`, `backtest` — un type non implémenté reste en file mais n'est jamais réclamé (`implemented=false`).

## File (Phase D)
Persistante JSON atomique 0600 (`job-queue.json` dans controlHome), **bornée à 1000 tâches**, idempotence par clé, **reprise après interruption** (running → queued au chargement), annulation, journal borné. Worker simulé : gestionnaires enregistrés uniquement — **aucun shell, aucune commande distante**.

## Sélection machine
`CapabilityRegistry.select()` : capacité `operational` + permission requise + état online/busy + ressources + charge ; **refus si aucune machine autorisée** (job failed avec motif). Identité vérifiée côté transport (mTLS, certificats épinglés — inchangé).

## Sécurité préservée
mTLS + identités séparées, pas de shell arbitraire, pas de secrets dans les tâches, Quant read-only/dry-run, inférence locale, aucune ouverture de port Internet.
