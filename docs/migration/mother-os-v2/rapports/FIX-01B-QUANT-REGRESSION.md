# FIX-01B — Régression Quant (quant-trading.test.mjs)

Date : 2026-11-30. Branche : `fix/v2-foundation-ci` (depuis `research/vibe-migration-audit`, base `0fdfffc`, RC5 `6cda37e…`). Modifications FIX-01 préservées. Aucun push, merge, déploiement ; aucun secret ; aucun identifiant de trading réel ; le moteur financier n'a jamais été démarré (fixture `requestUrl` factice uniquement).

## Étape 1 — Diagnostic

**Commandes** : `node --test tests/quant-trading.test.mjs` (sortie TAP complète capturée), worktree jetable `git worktree add --detach /tmp/wt-base 0fdfffc` puis comparaison, `git diff --stat HEAD origin/feat/quant-trading-independant -- …/quant-trading/ tests/quant-trading.test.mjs`, débogage par fixture VM isolée (`/tmp/dbg.mjs`).

**Constat** : les 5 échecs sont **identiques au commit de référence `0fdfffc`** (15/20 dans les deux cas) — régression préexistante, non causée par FIX-01. `main.js` du plugin est byte-identique entre `0fdfffc` et la branche courante. La branche `feat/quant-trading-independant` ne contient pas de correctif de ces comportements (son plugin est une version antérieure, 863 lignes de moins ; ses 2 commits portent sur l'isolation/monorepo).

**Causes réelles par test** :

| Test | Cause réelle | Preuve |
|---|---|---|
| 2 « Trading REST autonome… » (ligne 66) | **Race de fixture** : la sonde initiale `ping` (main.js:498) occupe le mutex `busy` de `run` (main.js:195) ; le clic « Connexion » est ignoré (main.js:202 `b.onclick=()=>run(fn)` retourne early). Mot de passe non vidé, pas de POST `token/login`. | Débogage VM : après un `setImmediate`, le clic fonctionne (password vidé, `POST …/api/v1/token/login`, statut « Données chargées ») |
| 3 « refuse les identifiants sur HTTP LAN… » (ligne 87) | Même race. La logique LAN→tunnel existe (main.js:240 : base `http://127.0.0.1:8766/` pour HTTP LAN) mais le clic est perdu. | idem |
| 19 « Operator… » (ligne 247) | Même race : pas de session → `updateOperator` (main.js:337) laisse START désactivé. | idem |
| 20 « Configuration Studio… » (ligne 274) | Même race : pas de session → section `strategy` sans bouton « Valider le brouillon ». | idem |
| 9 « accueil natif… » (ligne 148) | **Test obsolète / contrat de rendu** : `renderHome` (main.js:786) insère une ligne `<small>` version en `children[1]` et une carte « catalogue » en tête du bloc métriques ; le test indexait statut en `[1]` et 5 cartes. | Lecture de `renderHome` + DOM débogué : `[h2, small, p[status], div(métriques: catalogue + 5 cartes), p]` |

## Étape 2 — Corrections appliquées (fichier unique : `components/super-ia/tests/quant-trading.test.mjs`)

- Ajout d'un helper `settle()` (`setImmediate`) avec commentaire, et `await settle();` après `render()` dans les tests 2, 3, 19, 20 — laisse la sonde initiale terminer avant le clic.
- Test 9 : le statut est désormais repéré sémantiquement (`p[role=status]`) et les 5 cartes de services sont ciblées via `slice(1)` après la carte catalogue.
- **Aucune assertion affaiblie** (mêmes `assert.match` / `assert.equal`) ; **aucune modification du plugin** ni des protections Quant (read-only, dry-run, refus identifiants sur LAN, confirmation opérateur inchangés — elles sont justement exercées par ces tests).

## Étape 3 — Finalisation CI

- `.github/workflows/sonic-lab.yml` : la liste restrictive de branches push est remplacée par des **filtres de chemins** (`integrations/sonic-repl/**`, `integrations/obsidian/**`, `tests/sonic-*.test.mjs`, le workflow lui-même) — couvre toutes les branches de développement pertinentes.
- `.github/workflows/mother-ai-lab.yml` : **réintégration des contrôles du workflow imbriqué** `components/super-ia/.github/workflows/ci.yml` — `npm audit --audit-level=high`, `bash -n` des 7 scripts d'installation, `preflight.sh --strict`, greps négatifs sudo / pipe-to-shell. Tous exécutés localement avec succès (audit 0 vulnérabilité, 7 scripts OK, preflight 19 OK / 0 blocage, greps négatifs OK).
- Gestionnaire de référence super-ia : **npm conservé** (`package-lock.json`) ; `bun.lock` toujours non supprimé.

## Étape 4 — Validation (commandes exécutées)

| Commande | Résultat |
|---|---|
| `node --test tests/quant-trading.test.mjs` | **20/20 OK** |
| `node --test tests/*.test.mjs` (suite complète super-ia) | **267/267 OK** (6,2 s) |
| `python3 -m unittest tests.test_obsidian_migration` | **2/2 OK** |
| `go test ./...` (mother-link) | OK |
| `npm run build` (tsc) | OK (rejoué, inchangé) |
| YAML (PyYAML) des 2 workflows édités | OK |
| `git diff --check` | **OK** |

**Objectif 267/267 atteint.** Aucun blocage restant.

## Fichiers modifiés dans FIX-01B

- `components/super-ia/tests/quant-trading.test.mjs` (5 corrections de test)
- `.github/workflows/sonic-lab.yml` (filtres de chemins)
- `.github/workflows/mother-ai-lab.yml` (contrôles sécurité réintégrés)

## Risque UX résiduel documenté (checkpoint foundation)

Le mutex `busy` de la vue (`main.js:195`, `run`) **ignore silencieusement un clic utilisateur** lorsqu'une tâche de fond (sonde initiale `ping` passerelle, `main.js:498`) est en cours : le bouton paraît cliquable mais `run` retourne early (`main.js:202`). En usage réel Obsidian, la sonde est rapide et le comportement est correct (prouvé par le débogage VM) ; le risque résiduel concerne une sonde lente (tunnel SSH indisponible) où le premier clic serait perdu sans retour visuel. **Recommandation** : durcir `run` pour les actions explicites utilisateur (file d'attente ou forçage), à traiter en V05+, hors périmètre FIX-01B. Aucun changement de code effectué pour ce point.

## Recommandations

1. Voir « Risque UX résiduel » ci-dessus (mutex `busy` pendant la sonde initiale).
2. Le test 9 reste indexé sur la structure de `renderHome` ; le repérer par rôles/attributs ARIA serait plus robuste aux évolutions cosmétiques.
3. La branche `feat/quant-trading-independant` n'apporte pas de correctif à ces tests ; sa convergence (V03) portera sur les conflits de fichiers identifiés (15 fichiers).

## Critères de fermeture

- [x] 5 causes diagnostiquées avec preuves, comparaison `0fdfffc` et `feat/quant-trading-independant` effectuée sans fusion.
- [x] Corrections minimales, assertions non affaiblies, protections Quant intactes.
- [x] 267/267 tests super-ia, 2/2 migration, Go OK, `git diff --check` OK.
- [ ] Revue opérateur + commit (laissé à l'opérateur ; aucun push/merge).
