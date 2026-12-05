# GIT-FLEET-FINAL-01 — rapport de récupération (machine AZOTH-1 / GAMMA)

Date : 2026-12-05. Dépôt cible : github.com/propann/MU-TH-UR-6001. Aucun force-push, aucune suppression, aucun reset, aucune fusion develop/main. Contrôles P0 (gitleaks v8.30.1 vérifié + scan-public-safety) exécutés avant chaque push : 0 fuite.

## 1. Dépôts locaux examinés
- **C:\Users\azoth\mother** (MU-TH-UR-6001) + worktrees `wt-p1-qualif-01`, `wt-photo-integration`, `wt-recette-delivery`.
- Repos propann liés : `Documents/crypto-bot-freqtrade` (propann/freqtrade), `Documents/L-AZ-2` (propann/L-AZ-2), `TerraCraft` (propann/TerraCraft), `E:\Formation\veille-azoth` + copie D: (propann/MU-TH-UR-6000).
- Hors périmètre Mother : `Documents/CaretakerEditor`, `Documents/em5ii-custom`, `Documents/NMSE` (vectorcmdr/NMSE), `D:\OP1\repos\*` (18 repos OP1), `.codex/.tmp/plugins`.

## 2. Travail inédit récupéré et publié (vérifié par ls-remote)
| Branche de récupération | SHA distant | Contenu |
|---|---|---|
| `recovery/azoth-1/gamma-gpu-worker` | `440867d0eb4c703ee47494afe19367629caec837` | e0ec30e adaptateur GPU Windows mother-gamma (V06 : gamma.ts, gamma-cli.ts, gamma-probes.ts, tests) + 440867d doc GAMMA-01 (branche locale `feat/gamma-gpu-worker`, distante supprimée « gone ») |
| `recovery/azoth-1/memory-migration-01` | `f6b88cf9ed0c4cf692f5e0fb5f2c363479fc8f3c` | 309e411 spec MDF-01 + f6b88cf migration MDF 1.0, corbeille, tests, procédure BASCULE-IONOS-01 (branche locale `feat/memory-migration-01`, distante « gone ») |

## 3. Déjà présents sur GitHub (aucun doublon créé)
- Branches locales `fix/arcade-uat-01` (32 commits) et `fix/command-arcade-layout` (14) : 0 commit inédit vs origin (déjà fusionnés/publiés).
- `wt-recette-delivery` (HEAD a3a5bc8) : merge de branches publiées, 0 commit de contenu inédit.
- `integration/p1-convergence` : rapport GAMMA-P1-01 déjà poussé (7f64e43).
- freqtrade, L-AZ-2, TerraCraft, veille-azoth (MU-TH-UR-6000) : aucun commit non poussé, aucun stash.

## 4. Stash
Aucun stash dans aucun dépôt examiné.

## 5. Restant uniquement en local — justification
- `mother/identity/`, `mother/novpn/`, `mother/motherlink-staging/` (non suivis) : **clés privées et certificats** — jamais publiés (règles P0).
- `components/super-ia/tests/fixtures/raw-full/RAW_*.CR2/ORF` : captures privées — non publiables.
- `components/command-arcade/tests/engine.bundle.mjs` (modifié) : bruit CRLF uniquement, bundle régénéré par `test:engine` — exclu.
- `Documents/L-AZ-2` (modif non commise de AZ2_RESTE_A_FAIRE.md) : projet électronique personnel AZ2, dépôt séparé propann/L-AZ-2 — hors périmètre MU-TH-UR-6001.
- `Documents/NMSE` (modif MainStatsLogic.cs) : dépôt tiers vectorcmdr — non publiable par nous.
- `veille-azoth` : PDF personnel non suivi — données personnelles.
- CaretakerEditor, em5ii-custom, OP1 repos, TerraCraft : sans lien Mother ou déjà à jour.

## 6. Vérification finale
`git ls-remote origin 'recovery/azoth-1/*'` confirme la présence des branches publiées. Clone principal et worktrees laissés dans leur état (travaux préservés).
