# GIT-CONSOLIDATION-01 — Préparation de la consolidation des branches

Date : 2026-12-02 · Branche : `docs/git-consolidation-01` · **Aucune fusion, aucune suppression, aucun force-push exécutés.**

## 1. Inventaire (actualisé via `git fetch --prune`)
- **77 branches distantes**, 42 tags `archive/*`, bundle complet vérifié (`git bundle verify` OK, 14,9 Mo, historique complet → `/tmp/MU-TH-UR-6001-full.bundle`).
- **44 branches déjà fusionnées** dans la base `integration/nostromo-v2-unified` ; **33 avec commits uniques**.

## 2. Branches permanentes (protégées — 7)
`feat/network-11-ionos` (25 commits propres) · `feat/network-10b-activation` (24) · `feat/cloud-coolify-autonomy` (36) · `feat/mother-command-arcade` (4, ARCADE-03 @fc12b39) · `docs/mother-coordination-2026-12-02` (6) · `research/quant-lab-v2` (ancêtre de la base) · `integration/nostromo-v2-unified` (base de référence).

## 3. Branches actives identifiées à protéger également
`develop` (base des PR ouvertes), `ci/mother-ai-lab`, `feat/mother-link`, `fix/quant-research-ci`, `feat/sonic-lab-finition` (81 commits propres, PR #4), `feat/network-10a-persistence`, `feat/network-09b-qualification`, `feat/network-09-cloud-bridge`, `test/network-*`, `fix/network-remote-chat-qualification`, `feat/nostromo-infra-01`, `feat/mother-cloud-coolify`, `integration/mother-cloud-rc2`, `feat/eio-hyperliquid-recherche`, `workstation/thinkpad-v2`, `docs/nostromo-foundation`, `feat/mother-tool-guard`, `feat/mother-desktop-remote`, `feat/nostromo-02`, `feat/mother-private-gateway`, `feat/link-security-01`, `feat/quant-trading-independant`, `feat/mother-private-cloud-study`, `feat/mother-memory-ux`, `docs/feuille-de-route-porte-profils`, `feat/obsidian-mcp`, `research/mother-v2-vision`, `main`.

## 4. PR ouvertes (6) — dépendances
#3 develop→main (Sonic Lab signal) · #4 feat/sonic-lab-finition→develop · #5 fix/quant-research-ci→develop · #6 ci/mother-ai-lab→develop · #7 feat/mother-tool-guard→develop · #8 feat/mother-link→develop. **Bloquent la suppression de develop et des 5 branches en PR.**

## 5. Commits uniques à conserver
Toutes les branches « ACTIVE » ci-dessus (33) conservent leurs commits propres via le bundle complet + branches inchangées. Les 44 fusionnées n'ont aucun commit unique (ancêtres de la base).

## 6. Ordre de convergence proposé vers les 7 branches permanentes
1. Clôturer/fusionner les PR #3–#8 (dans l'ordre #5, #6, #7, #8, #4, #3) vers `develop`, puis `develop` → `integration/nostromo-v2-unified`.
2. Rebaser/intégrer les travaux réseau actifs (`feat/network-09*`, `10a`, `10b`, `11`) dans l'ordre numérique vers leurs branches permanentes.
3. Intégrer `feat/cloud-coolify-autonomy` et `feat/mother-cloud-coolify`/`integration/mother-cloud-rc2` vers `feat/cloud-coolify-autonomy`.
4. Fusionner `feat/mother-command-arcade` (déjà à jour) vers `integration/nostromo-v2-unified` quand validé.
5. Archiver par tags `archive/*` les branches fusionnées sans tag, puis supprimer.

## 7. Candidates à la suppression (44 fusionnées, non protégées) — JUSTIFICATION : ancêtres de la base, 0 commit unique
35 déjà couvertes par un tag `archive/*` :
(cf. liste `git tag -l archive/*` — 42 tags existants).

9 sans tag archive — **créer le tag `archive/<branche>` AVANT suppression** :
`architecture/mother-os-v2`, `feat/mother-nostromo-04a-convergence`, `feat/mother-nostromo-foundation` (fusionnées, sans PR) ;
`develop`, `ci/mother-ai-lab`, `feat/mother-link`, `fix/quant-research-ci` (**NON supprimables tant que PR ouvertes — bloquées**) ;
`integration/nostromo-v2-unified`, `research/quant-lab-v2` (**protégées — jamais supprimées**).

## 8. Commandes préparées (NON exécutées)
```bash
# archivage préalable des 3 branches fusionnées sans tag
for b in architecture/mother-os-v2 feat/mother-nostromo-04a-convergence feat/mother-nostromo-foundation; do
  git tag "archive/$b" "origin/$b" && git push origin "archive/$b"
done
# suppression distante des 35+3 branches fusionnées (après validation opérateur)
git push origin --delete <branche>   # une par une, jamais --force
# vérifications préalables par branche : git merge-base --is-ancestor origin/<b> origin/integration/nostromo-v2-unified
```

## 9. Contrôles effectués
Bundle complet vérifié · 7 branches protégées confirmées présentes et non touchées · PR ouvertes cartographiées · aucune modification applicative.
