# FIX-06 — Convergence Tool Guard

Date : 2026-11-30. Branche `fix/v2-tool-guard` (depuis `af57403`). Mode BUILD contrôlé. Aucune fusion de branche, aucun déploiement, aucun service actif modifié. Moteur de trading untouché, Quant read-only, fournisseurs IA distants toujours bloqués.

## Phase A — Analyse des 6 commits (aucune fusion automatique)

| Commit | Contenu | Statut vs HEAD |
|---|---|---|
| `384e32e` | `selectToolNames` restrictif (intention explicite) + commentaire « liste exposée = liste autorisée » | **manquant → récupéré** |
| `1159634` | retry des enveloppes textuelles **sans exécution**, prompt mémoire seulement si `useMemory`, message « aucun outil disponible » | **manquant → récupéré** (via `textualToolCall` + correctifs `server.ts`) |
| `3b19a00` | tests chat-policy (code sans outil, enveloppes textuelles) | **récupérés** |
| `2a38360` | fixture knowledge-chat : consentement explicite mémoire+Inbox | **récupéré** |
| `cd4f004` | support combiné mémoire + Inbox explicite | **récupéré** (inclus dans chat-policy) |
| `28c048a` | `scripts/mother-benchmark-local.mjs` (benchmark Ollama réel, lecture seule) | **récupéré** (non exécuté ici, nécessite Ollama) |

Déjà présents dans RC5 : **l'autorisation effective côté serveur** (`server.ts` : `Outil désactivé pour ce message.` si l'outil demandé n'est pas dans la sélection) — l'autorisation ne dépend donc pas du seul jugement du modèle. Écarté : la modification du workflow `mother-ai-lab.yml` de la branche (elle supprimait les contrôles sécurité FIX-01 ; conservés).

## Phase B — Développement

- `chat-policy.ts` : version restrictive de la branche (sélection par intention explicite ; `write_file` jamais exposé au chat ; brouillons Inbox/musique uniquement avec destination explicite ; `textualToolCall` ajouté).
- `server.ts` : import `textualToolCall` ; retry d'enveloppe textuelle **sans exécution** (max 1, puis erreur explicite) ; prompt `memory_propose` uniquement si mémoire active ; message système « aucun outil disponible » quand la sélection est vide. Le refus serveur (`availableTools`) inchangé et toujours appliqué avant exécution.
- Tests portés : `chat-policy.test.mjs`, `knowledge-chat.test.mjs` (assertions renforcées, aucune affaiblie).
- Préservé : recherche web (`web_search`/`web_fetch`), mémoire, diagnostics, musique, Quant read-only, blocage IA distante, auth/SSRF/Host/Origin/jetons (FIX-03/04/05 intacts — suite verte).

## Phase C — Benchmark (simulé, aucun résultat de performance inventé)

- `scripts/mother-benchmark-local.mjs` récupéré (benchmark réel Ollama, non exécuté ici).
- **Nouveau** `scripts/mother-toolguard-scenarios.mjs` : 9 scénarios avec réponses simulées (salutation, recherche doc, recherche web, diagnostic, Quant, écriture autorisée Inbox, outil interdit `write_file`, injection de prompt dans une source, enveloppe textuelle). Mesure uniquement sélections/refusils. Résultat observé : `outil-interdit` et `injection-source` → `selected: []`, `write_file` refusé ; `enveloppe-textuelle` détectée (`textualEnvelope: true`) et jamais exécutée.

## Phase D — Qualification

| Commande | Résultat |
|---|---|
| `npm run build` | OK |
| `node --test tests/tool-guard.test.mjs` | 3/3 OK (scénarios + refus serveur avec `toolsAvailable:0`, `toolTurns:1`, aucun fichier écrit) |
| `node --test tests/*.test.mjs` | **300/300 OK** |
| `python3 -m unittest tests.test_obsidian_migration` | 2/2 OK |
| `go test ./...` (mother-link) | OK |
| `node --check` scripts, `bash -n` | OK |
| `git diff --check` | OK |

## Risques résiduels

- La sélection repose sur des regex d'intention : une question ambiguë peut sélectionner moins d'outils que prévu (sûr : refus par défaut) — jamais plus, sauf bogue de regex (couvert par tests).
- L'enveloppe textuelle n'est jamais exécutée ; le modèle peut insister une fois, puis erreur explicite.
- Le benchmark réel (`mother-benchmark-local.mjs`) nécessite Ollama et un catalogue : à exécuter hors conversation active, par l'opérateur.

## Critères de fermeture

- [x] 6 commits analysés, protections pertinentes récupérées, incompatibles écartées (workflow), aucune fusion.
- [x] Sélection/autorisation séparées, refus effectif serveur, tests 300/300, migration 2/2, Go OK, `diff --check` OK.
- [x] Deux commits distincts (code/doc) sur `fix/v2-tool-guard` ; aucun push (réservé opérateur).
