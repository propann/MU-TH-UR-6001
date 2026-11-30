# FIX-05 — Consolidation sécurité (avant convergence Tool Guard / Sonic V4)

Date : 2026-11-30. Branche `fix/v2-security-consolidation` (depuis `762ca85`). Mode BUILD contrôlé. Aucun déploiement, fusion, accès aux secrets, ni modification du moteur de trading. Inférence 100 % locale préservée. Aucun commit historique réintégré intégralement.

## Phase A — Sécurité réseau (terminée)

| Élément | Réalisation | Preuve / test |
|---|---|---|
| TOCTOU DNS webFetch | `webFetch` réécrit : transport `pinnedWebRequest` (node http/https) avec `lookup` épinglé sur les adresses résolues **et validées** (`resolvePublicAddresses` refuse toute IP privée) ; chaque redirection re-validée, max 5 sauts. **TLS préservée** : certificat vérifié pour l'hôte demandé (rejectUnauthorized par défaut). Transport injectable pour tests. | `network-security.test.mjs` : aucune adresse privée jamais épinglée, redirect vers `127.0.0.1`/`10.0.0.5` refusé avant connexion, boucle infinie → « Trop de redirections » |
| Bearer borné à une origine approuvée | `SUPERIA_LAN_ORIGIN` : si définie, toute requête LAN avec un `Origin` différent → 403 | `security-consolidation.test.mjs` (200 vs 403) |
| Bearer jamais retransmis en redirection | Client Obsidian : toute réponse 301/302/303/307/308 → erreur « Redirection refusée par le client » (aucun renvoi) | test statique + `node --check` |
| Fichiers de jetons | `loadLanToken` refuse les liens symboliques (lstat) ; `saveLanToken` supprime un symlink existant avant écriture atomique 0600 ; répertoire resserré à 0700 s'il est écrivable par groupe/autrui | test symlink + perms 0600/0700 |
| Révocation SSE | Déjà en place (FIX-04) : re-vérification 5 s, flux coupé après révocation | test FIX-04 (flux fermé < 9 s) |

## Phase B — Matrice des protections historiques (3337e9c, b008a0e, abf95a9)

| Protection | Statut | Action FIX-05 |
|---|---|---|
| Bearer LAN 8765 + persistance 0600 + appairage loopback | déjà présent (FIX-03) | consolidé (timingSafeEqual, rotation/révocation, origine approuvée) |
| SSRF redirects / Host allowlist / CSP / CORP | déjà présent (FIX-04) | + TOCTOU DNS résolu (Phase A) |
| `write_file` anti-symlink, SKIP_DIR_RE, anti-ReDoS, modèles remote exclus, vault sans chemins absolus (3337e9c) | **présents sous autre forme** dans RC5 (SENSITIVE_FILE_RE, SKIP_DIR_RE, SEARCH_MAX_PATTERN, filtres remote_model, vault/status) | rien à récupérer |
| Retrait web_search/web_fetch du chat (abf95a9) | **incompatible avec la politique actuelle** (recherche web légitime préservée en FIX-04 ; local-only = inférence) | **non appliqué**, test de garde |
| `CODEX_HOME` retiré de l'env des processus gérés (fuite de jetons ~/.codex) | **manquant** | appliqué (`process-runner.ts`) |
| Config corrompue → erreur explicite (pas de défauts silencieux) | **manquant** | appliqué (`core/config.ts`) |
| Nom d'exécutable de validation sans séparateur (anti-injection) | **manquant** | appliqué (`runtime/validation.ts`) |
| Sandbox agent `network: "isolated"` (Bubblewrap) | **manquant** (source disait `"host"`, les mocks de tests disaient déjà `isolated`) | appliqué (`sandbox-preflight.ts`) |
| `/api/agent/order` enregistré « planned », aucune exécution fictive | présent sous autre forme (501 « non raccordée ») | rien |
| Gitleaks, Change Guard, Process Runner, isolation agents (vibe-executor bloque non-dryRun) | déjà présents dans RC5 (`gitleaks.test.mjs`, `change-guard*`, `process-runner.test.mjs`, `sandbox*`, `vibe-adapter/executor`) | rien |

## Phase C — Qualification

| Commande | Résultat |
|---|---|
| `npm run build` (tsc) | OK |
| `node --test tests/security-consolidation.test.mjs` | 7/7 OK |
| `node --test tests/*.test.mjs` (suite complète) | **294/294 OK** |
| `python3 -m unittest tests.test_obsidian_migration` | 2/2 OK |
| `go test ./... && go vet ./...` (mother-link) | OK |
| `node --check` plugin Obsidian | OK |
| Contrôles CI locaux : `bash -n` (install + maintenance), `preflight.sh --strict` | OK |
| `git diff --check` | OK |

Aucune assertion modifiée pour masquer un défaut.

## Risques résiduels

- Le pinning DNS élimine le TOCTOU de webFetch ; les autres appels réseau internes (Ollama, Quant, Mother Link mTLS) restent sur adresses fixes loopback/LAN configurées.
- `SUPERIA_LAN_ORIGIN` est optionnelle : sans elle, la protection repose sur le Bearer + vérification same-origin existante.
- Sandbox `isolated` : les runs d'agents nécessitant le réseau échoueront volontairement (politique local-only).

## Critères de fermeture

- [x] Phases A/B/C/D couvertes ; suite 294/294 ; migration 2/2 ; Go OK ; CI local OK ; `diff --check` OK.
- [x] Commits distincts code/doc sur `fix/v2-security-consolidation` ; aucun push (réservé opérateur).
