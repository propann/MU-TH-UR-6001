# MOTHER-LINK-V2 — infrastructure de calcul distribué personnelle (V06)

Date : 2026-11-30. Branche `feat/mother-v2-link`. Arrêt après la première implémentation fonctionnelle.

## Phase A — Audit (ce qui existe réellement)
- **Transport Go** (`components/mother-link`) : mTLS TLS1.3, identités séparées (coordinateur/télémétrie/Quant), routes `/v1/node|inventory|gpu`, proxy Ollama, digest épinglé — **réutilisé tel quel, non modifié**.
- **ChatNodePool** : baux en mémoire, sélection Link avant legacy, vérification digest — réutilisé.
- **Registre V05 / contrats V05B** : base pour déclarer capacités et tâches.
- **À développer (fait ici)** : registre dynamique de machines/capacités, contrat de tâches, file persistante + worker.

## Phases B–D livrées
Registre de capacités (`capabilities.ts`), contrat + file persistante bornée avec reprise (`jobs.ts`), worker simulé avec sélection machine et refus des non autorisées (`worker.ts`). Capacité `job-queue` déclarée sur le module `mother-link`.

## Qualification
Build TS PASS ; suite **317/317** (314 préservés + 3 nouveaux) ; `go test -race` + vet PASS ; migration 2/2 ; `git diff --check` PASS. Tests 100 % simulés (machines fictives, hash fictifs) ; aucune donnée personnelle réelle.

## Limites
File locale uniquement (pas encore distribuée entre nœuds — V06 suite) ; types de tâches tous `planned` sauf exécution simulée ; pas de persistance des machines entre redémarrages.
