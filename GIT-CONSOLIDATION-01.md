# GIT-CONSOLIDATION-01 — Inventaire & plan de convergence (2026-12-02)

Responsable : Vibe Beta. Aucune suppression, aucune fusion officielle, aucun force-push effectués.

## 1. Inventaire (état réel au 2026-12-02)
- 77 branches distantes, 78 branches locales, 42 tags `archive/*`, base `integration/nostromo-v2-unified` @c822745.
- **44 branches déjà fusionnées** dans la base (sans commits uniques).
- PR ouvertes : #3 develop→main, #4 sonic-lab-finition, #5 fix/quant-research-ci, #6 ci/mother-ai-lab, #7 mother-tool-guard, #8 mother-link (toutes → develop).
- Bundle complet vérifié : `~/.local/share/mother-backups/MU-TH-UR-6001-git-consolidation-01.bundle` (14,8 Mo, sha1, `git bundle verify` OK, mode 600).

## 2. Branches protégées (SHA exacts, à conserver impérativement)
| Branche | SHA |
|---|---|
| feat/mother-command-arcade (Arcade suspendu après ce SHA) | fc12b39 |
| feat/network-10b-activation | 9b1f7be |
| feat/network-11-ionos | b004d18 |
| feat/cloud-coolify-autonomy (ChatGPT) | 547e80d |
| docs/mother-coordination-2026-12-02 | f419580 |
| integration/nostromo-v2-unified | c822745 |
| feat/eio-hyperliquid-recherche (recherche Quant) | d4ffeba |

## 3. Branches avec commits uniques non intégrés (33)
Top : sonic-lab-finition 81, cloud-coolify-autonomy 36, network-11-ionos 25, network-10b 24, network-10a 23, network-09b 22, obsidian-mcp 21, network-09-cloud-bridge 21, test/network-07a-alpha 20, fix-cloud-02 18, fix/network-remote-chat-qualification 16, nostromo-infra-01 16, mother-cloud-coolify 16, test/network-06b 14, integration/mother-cloud-rc2 14, test/network-06-convergence 13, eio-hyperliquid 12, thinkpad-v2 8, docs/nostromo-foundation 8, mother-tool-guard 7, mother-desktop-remote 7, coordination 6, nostromo-02 5, private-gateway 4, command-arcade 4, link-security-01 3, quant-trading-independant 2, private-cloud-study 2, memory-ux 2, feuille-de-route 2, research/mother-v2-vision 1, main 1, docs/git-consolidation-01 1.

## 4. Classification proposée (aucune action exécutée)
- **Conserver** : les 7 branches protégées + `main` + `develop`.
- **Intégrer (ordre de convergence sans conflit, du plus ancien socle au plus récent)** : 1) docs/nostromo-foundation → 2) nostromo-02 → 3) mother-tool-guard → 4) obsidian-mcp → 5) link-security-01 → 6) network-* (09-cloud-bridge → 09b → 07a → 06-convergence → 06b) → 7) private-gateway → 10a → 10b → 11 → 8) cloud-coolify-autonomy (ChatGPT, coordination requise) → 9) sonic-lab-finition, fix-cloud-02, mother-cloud-coolify, nostromo-infra-01, thinkpad-v2, quant/recherche (lecture seule), docs diverses.
- **Archiver** : branches déjà fusionnées (44) → tags `archive/*` existants à compléter, branches conservées telles quelles.
- **Suppression proposée** : aucune branche supprimée ; liste ci-dessus = candidats futurs après validation opérateur et bundle vérifié.

## 5. Dépendances
- network-10b dépend de network-10a ← network-09b ← network-09-cloud-bridge ← test/network-07a-alpha ← test/network-06b ← test/network-06-convergence ← private-gateway + mother-desktop-remote (déjà intégrés).
- cloud-coolify-autonomy : territoire ChatGPT, ne pas toucher sans coordination.
- Arcade : suspendu après fc12b39, travaux préservés intégralement.
