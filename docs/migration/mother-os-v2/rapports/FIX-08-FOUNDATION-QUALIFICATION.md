# FIX-08 — Qualification de la fondation Mother V2

Date : 2026-11-30. Branche `integration/mother-v2-foundation` (depuis `e991d5b`). Mode BUILD contrôlé. Aucun déploiement, aucune fusion main/develop, aucun moteur de trading démarré, aucun service de production touché.

## Phase A — Test audio Sonic : cause racine prouvée et corrigée

**Preuve** : même un `file:///tmp/trivial.html` minimal retournait `ERR_FILE_NOT_FOUND` dans le Chromium snap du bac à sable ; un fichier sous `~/tmp-chrome-test/` chargeait, mais pas sous un répertoire caché (`~/.hiddentest/`). **Cause racine** : le Chromium snap ne lit `file://` que dans des répertoires non cachés sous `$HOME` ; `browser-audio.mjs` utilisait `mkdtemp(tmpdir())` → `/tmp` → la page de test ne se chargeait jamais → `window.ready` jamais vrai. Ce n'était donc **pas** une limitation du moteur.

**Correctif** (1 fichier, assertions et délais inchangés) : répertoire de test sous `mkdtemp(join(homedir(),'sonic-browser-test-'))` dans `tests/browser-audio.mjs`. Exécution avec `CHROME_BIN=/snap/bin/chromium` :

| Élément | Résultat |
|---|---|
| Page autonome + iframe sandboxée | charge OK |
| `window.ready` | atteint |
| PLAY / signal Web Audio mesurable | **PASS** — « Signal Strudel non nul mesuré dans iframe isolée » |
| UPDATE (édition code) | PASS |
| STOP (silence complet) | PASS (statut « STOP », peak < 0.0001) |
| Scénarios (samples Azothwave, rack, undo, etc.) | **22 PASS, 0 FAIL** |

Écoute physique réelle : non réalisée ici (réservée à l'opérateur, recette séparée).

## Phase B — Audit régressions vs RC5 / Sonic V4 / Tool Guard

Aucune perte fonctionnelle détectée : suite Super IA 310/310 (inclut web, chat, mémoire/RAG, Tool Guard, auth, réseau), tests Sonic 66/66, Quant Python 120/120, console Quant 31/31 + lint + build, migration 2/2, Go race+vet+cross-build OK. **CSP durcie (FIX-04) compatible** : le moteur Sonic tourne dans son iframe sandboxée avec sa propre CSP (`connect-src 'none'`) ; le cockpit principal n'a plus besoin d'`unsafe-eval` ; tests web OK.

## Phase C — Qualification complète (PASS/FAIL/NOT RUN)

| Test | Résultat |
|---|---|
| Build TypeScript super-ia | **PASS** |
| Suite complète Super IA (310 tests) | **PASS** |
| Tests Sonic (sonic-repl, 66) | **PASS** |
| Tests Sample Engine (inclus ci-dessus + scénario Azothwave navigateur) | **PASS** |
| Test audio navigateur Chromium headless | **PASS** (22 PASS, signal mesuré, PLAY/UPDATE/STOP) |
| Build Vite + bundle embarqué `sonic-engine.html` | **PASS** |
| Go test -race + vet + cross-build windows/amd64, linux/arm64 | **PASS** |
| Tests Python Quant (120) | **PASS** (après install dépendance d'env `pyarrow`, hors dépôt) |
| Console Quant : bun test 31/31 + lint + build | **PASS** (exécutés dans `console/` ; `bun run lint` à la racine freqtrade échoue sur le filtre workspace — **préexistant**, hors périmètre) |
| Tests migration (2) | **PASS** |
| Validation statique Az-N8N (`scripts/validate.sh`) | **PASS** (aucun conteneur démarré) |
| Contrôles CI : npm audit high, bash -n, preflight --strict, greps sudo/pipe | **PASS** (0 vulnérabilité) |
| Scan trivy Az-N8N (CI) | **NOT RUN** (nécessite Docker ; non disponible/autorisé ici) |
| `git diff --check` | **PASS** |

## Phase D — Inventaire définitif des composants et contrats

| Composant | Contrat | État |
|---|---|---|
| Mother Core (super-ia `server.ts` + CLI) | HTTP/SSE loopback 3210 ; entrée LAN 8765 Bearer (lan-auth, rotation/révocation) | qualifié |
| Mother Link | mTLS TLS1.3, identités, digest — inchangé | qualifié (go race/vet/cross) |
| Mémoire / RAG | SQLite local, Inbox création-exclusive | qualifié (suite) |
| Chat local + Tool Guard | sélection outils par intention + refus serveur effectif | qualifié (FIX-06, 300→310) |
| Quant Core | read-only, dry-run, MOTHER_QUANT_ENABLED | qualifié (120 py + 31 bun) |
| Sonic Native V4 + Sample Engine | iframe sandboxée, CSP `connect-src 'none'`, PLAY/STOP/UPDATE | qualifié (66 + navigateur 22 PASS) |
| Obsidian bridge | liste blanche 19 routes + Bearer, pas de redirect, token scoping | qualifié |
| Auth LAN | `lan-auth.ts` réutilisable par le cockpit futur | qualifié |
| Az-N8N | validation statique OK ; trivy non exécuté (Docker) | partiel |

## Commits (branche `integration/mother-v2-foundation`, aucun push)
- code : correctif `browser-audio.mjs` (répertoire lisible par Chromium)
- doc : ce rapport
