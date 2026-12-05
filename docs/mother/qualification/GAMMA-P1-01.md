# GAMMA — P1-QUALIFICATION-01 — rapport technique expurgé

- **Machine** : AZOTH-1 (GAMMA), Windows 11 Pro, 2× Xeon E5-2680 v4 (56 threads), 47,9 Go RAM, RTX 4060 Ti 16 Go, disques C: 381/476 Go, D: 136/224 Go, E: 185/477 Go.
- **Outils** : git 2.55.0, node v26.14.0, npm 11.21.3, python 3.12.10, go 1.27.4 ; docker et bun absents (non requis pour ce lot).
- **Services/ports GAMMA** : ollama :11434 (loopback, 10 modèles), Mother Link :8767 (cert node-002), worker NOVPN connecté :18444, VMware 902/912, Logitech 59869, Brother 54950.
- **SHA testé** : `f7ef201c0a6309123d492c6a8c447eaf05078cef` = HEAD de `integration/p1-convergence` (vérifié après `git fetch origin` ; `git ls-remote` conforme).
- **Worktree** : `C:\Users\azoth\wt-p1-qualif-01` (propre, isolé). Clone principal `C:\Users\azoth\mother` inchangé (branche `fix/command-arcade-layout`, modifications locales préservées : 1 fichier modifié + non suivis identity/, novpn/, motherlink-staging/, fixtures RAW). Worktrees existants wt-photo-integration / wt-recette-delivery intacts. Aucun commit non poussé préexistant.

## LOT 3 — résultats (components/super-ia, branche P1)

| Étape | Commande | Résultat |
|---|---|---|
| Install verrouillée | `npm ci --no-audit --no-fund` | **EXIT=0** (lockfile respecté) |
| Build | `npm run build` (tsc + build-info) | **ÉCHEC, EXIT=2** — 5 erreurs TS2554 |
| Tests | `npm test` (= build + node --test) | **NON EXÉCUTÉS, EXIT=2** — bloqués par le build (mêmes 5 erreurs) |
| Scanner P0 (workflow public-safety.yml) | `node scripts/security/scan-public-safety.mjs --root . --rules scripts/security/public-safety.rules.public.json` | **0 fuite** (46 fichiers scannés) |
| Régression scanner | `node --test tests/security-*.test.mjs` | **pass 10 / fail 2** — échecs EPERM symlink Windows (C:\etc\hostname, privilège symlink), limitation plateforme, pas une fuite |
| gitleaks v8.30.1 (binaire windows x64, SHA256 vérifié d29144de…fc4e) | `detect --source . --config .gitleaks.toml --redact` | 696 commits, **3 hits, tous faux positifs** : fixture test (tests/security-publish.test.mjs:23, commentaire), label UI `mother-ui-v19` (mother-desktop/src/ui.ts:17), exemple FQDN pédagogique `dc01.entreprise.lan` (command-arcade tssrCurriculum.ts:392) |
| Recette isolée | `node dist/index.js web --host 127.0.0.1 --port 3250` avec SUPERIA_HOME synthétique (`C:\Users\azoth\p1-recette-home`, coffre synthétique) | **Démarrée, healthz 200 localOnly**, arrêtée après vérification (dist embarqué présent ; SHA embarqué non vérifiable car build en échec) |

## Erreurs exactes (build) — à remonter à ChatGPT, aucune correction improvisée
```
src/control/backup-manager.ts(144,82): error TS2554: Expected 0 arguments, but got 1.
src/control/backup-manager.ts(314,94): error TS2554: Expected 0 arguments, but got 1.
src/control/backup-manager.ts(317,116): error TS2554: Expected 0 arguments, but got 1.
src/control/backup-manager.ts(345,127): error TS2554: Expected 0 arguments, but got 1.
src/security/vault.ts(124,67): error TS2554: Expected 0 arguments, but got 1.
```
(Appels à `readRegularFile(...)` / `randomBytes(16)` résolus vers des symboles locaux à 0 argument — probable conflit de déclaration dans le périmètre P1.)

## Blocages
- **Build tsc en échec (5× TS2554)** → `npm test` non exécuté, recette navigateur (Gate 2 complète) non qualifiée, SHA embarqué non vérifiable.
- docker absent → contrôle `docker compose config` de mother-cloud non exécuté (hors lot 3).
- Tout FAIL bloque la promotion (P1-QUALIFICATION Gate 3).

## État Git
- Branche : `integration/p1-convergence` @ f7ef201 + ce rapport (commit unique, aucun force-push).
- Travaux locaux du clone principal préservés et non publiés.
