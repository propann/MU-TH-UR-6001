# FIX-01 — Stabilisation 01 (Mother V2)

Date : 2026-11-30. Mode : BUILD contrôlé, clone isolé `/home/azoth/MU-TH-UR-6001-vibe`.
Branche : `fix/v2-foundation-ci` créée depuis `research/vibe-migration-audit` (HEAD `0fdfffc43297ff85c6c912d1eb5a9cc0bb3ad5fb`, base RC5 `6cda37e…`). Arbre propre avant modification ; aucune modification préexistante altérée. **Aucun commit, push, merge, déploiement ; aucun secret lu ; aucun service démarré ; moteur de trading untouché.**

## 1. Fichiers modifiés et diff

| Fichier | Correction |
|---|---|
| `tests/test_obsidian_migration.py:10-13` | Chemin Node non portable `/home/azoth/.local/bin/node` remplacé par `shutil.which('node') or shutil.which('nodejs')` avec erreur explicite si absent. |
| `.github/workflows/sonic-lab.yml:3` | Déclenchement push élargi : `branches: [feat/sonic-lab-integrated, feat/sonic-lab-finition, fix/sonic-lab]` (branches de développement Sonic pertinentes identifiées en V03). |
| `.github/workflows/mother-link.yml:75,96` | Noms d'artefacts `…-rc4` → `…-rc5` (packaging RC5). |
| `components/mother-link/deploy/build-deb.sh:17,44` | Version deb `0.1.0~rc4` → `0.1.0~rc5` (control + nom de fichier). |
| `components/freqtrade/.github/workflows/ci.yml:15` | `python-version: '3.11'` → `'3.12'` pour cohérence avec `.github/workflows/quant-core.yml` (mêmes `requirements-research.txt`). |

Diff complet vérifié ci-dessus (9 insertions, 7 suppressions, 5 fichiers). `git diff --check` : **OK**. YAML parsé (PyYAML) : OK. `bash -n build-deb.sh` : OK. `py_compile` du test : OK.

## 2. Points examinés sans modification de fichier

- **Lockfiles super-ia** : `package-lock.json` et `bun.lock` coexistent, mais tous les workflows (racine `mother-ai-lab.yml`, imbriqué `components/super-ia/.github/workflows/ci.yml`) utilisent **npm** (`npm ci` / `npm install`). **Gestionnaire de référence : npm / `package-lock.json`.** `bun.lock` n'est référencé par aucun workflow de super-ia (bun n'est utilisé que pour la console freqtrade) : conservé sans suppression prématurée, à purger lors d'une mission dédiée.
- **Workflows imbriqués vs racine** : le workflow imbriqué `components/super-ia/.github/workflows/ci.yml` contient des contrôles absents de la racine `mother-ai-lab.yml` : `npm audit --audit-level=high`, `bash -n` des 7 scripts d'installation, preflight Pi read-only `--strict`, grep négatifs (sudo, pipe-to-shell). La racine ne fait que build + tests + `bash -n` d'un script.
- **Contrôles de sécurité manquants (proposition)** : porter dans `.github/workflows/mother-ai-lab.yml` les 4 contrôles ci-dessus du workflow imbriqué, afin que la branche d'audit bénéficie des mêmes garde-fous que main. **Non appliqué dans FIX-01** (proposition soumise à revue opérateur).
- **Versions** : Node engines `>=22.5` / CI Node 22 / hôte v22.23.4 : cohérent. TypeScript `^5.8.3`, target ES2022 : cohérent. Go `go 1.23` (go.mod) / hôte go1.27.4 : compatible. Python : incohérence 3.11 vs 3.12 corrigée (voir diff).
- **RC4 résiduel** : labels d'artefacts et version de paquet deb corrigés (voir diff) ; `build-windows.ps1` ne contient aucune version RC4.

## 3. Commandes réellement exécutées et résultats

| Commande | Résultat |
|---|---|
| `python3 -m unittest tests.test_obsidian_migration -v` | **2/2 OK** (0,677 s) — le test de migration simulé fonctionne désormais avec un Node résolu via le PATH |
| `cd components/mother-link && go test ./... && go vet ./...` | **OK** (0,025 s), vet propre |
| `cd components/super-ia && npm ci --ignore-scripts` | OK, 3 paquets, 0 vulnérabilité |
| `npm run build` (tsc) | **OK**, compilation propre |
| `node --test tests/*.test.mjs` | **267 tests : 262 pass, 5 fail** (8,3 s) |
| `node --test tests/quant-trading.test.mjs` (isolé) | 20 tests : 15 pass, **5 fail** |
| `node --test tests/web.test.mjs` (isolé) | 10/10 OK |

## 4. Erreurs restantes (non corrigées — hors périmètre FIX-01)

Les 5 échecs sont tous dans `components/super-ia/tests/quant-trading.test.mjs` (lignes 66, 87, 148, 247, 274) : « Trading REST autonome : connexion, lecture, session non persistée et déconnexion » (ex. mot de passe `password-test` conservé au lieu de `''`, ligne 75), « Trading refuse les identifiants sur HTTP LAN… », « accueil natif au démarrage sans iframe… », « Operator : confirmation explicite… », « Configuration Studio : brouillon validé… ». **Préexistant au commit `0fdfffc`** : le diff FIX-01 ne touche aucun code ni test de super-ia. Aucun contournement effectué. Piste : ces tests recoupent le périmètre de la branche divergente `feat/quant-trading-independant` (V03) — à traiter lors de la convergence, pas ici.

## 5. Recommandations

1. Intégrer la proposition de récupération des contrôles de sécurité (npm audit, bash -n install, preflight strict, grep sudo/pipe) dans le workflow racine `mother-ai-lab.yml`.
2. Purger `components/super-ia/bun.lock` dans une mission dédiée après confirmation qu'aucun outil ne l'utilise.
3. Traiter les 5 échecs `quant-trading.test.mjs` lors de la convergence de `feat/quant-trading-independant` (V03), avec revue du plugin de trading — aucune modification du moteur.
4. Rejouer la suite complète après chaque prochaine correction ; conserver ce rapport et le diff pour revue opérateur.

## 6. Critères de fermeture FIX-01

- [x] Branche `fix/v2-foundation-ci` créée, arbre initial propre préservé.
- [x] 5 corrections appliquées, diff contrôlé, `git diff --check` OK.
- [x] Build super-ia OK ; tests Go OK ; tests migration 2/2 OK ; suite super-ia exécutée intégralement (262/267).
- [x] Échecs restants identifiés précisément, non contournés, hors périmètre.
- [ ] Revue opérateur + commit (laissé à l'opérateur, aucun push/merge effectué).
