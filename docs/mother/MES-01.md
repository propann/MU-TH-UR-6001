# MES-01 — Application du Mother Engineering Standard 1.0 (2026-12-03, base 03bffcb)

## LOT 1 — 16 branches restantes (état exact)
main c1abba0 · develop 22eb2d4 · integration/nostromo-v2-unified 03bffcb (contient develop) · ci/mother-ai-lab cb85e60 · docs/mother-coordination-2026-12-02 8ee514c · feat/alpha-creative-finalisation 7e79487 (worktree drestore) · feat/cloud-canonical-desktop 6e4badb · feat/cloud-coolify-autonomy 0690462 · feat/eio-hyperliquid-recherche d4ffeba (Quant, protégée) · feat/gamma-gpu-worker 440867d (protégée) · feat/mother-link 574c3a3 · feat/mother-tool-guard 28c048a · feat/quant-trading-independant 7783f21 · feat/sonic-lab-finition 19ba50b · fix/quant-research-ci 779dbc9 · research/mother-v2-vision 2948e88.
**PR ouvertes : 5** (#3 develop→main, #4 sonic-lab-finition, #5 fix/quant-research-ci, #7 tool-guard, #8 mother-link) — l'« 1 PR » annoncé précédemment était un artefact de comptage après clôture de #6. Traitement final : #6 clôturée (contenu intégré) ; #3-#5-#7-#8 à traiter par décision documentée (contenu souvent déjà convergé).

## LOT 2 — Plan Git final
Canonique 03bffcb ⊇ develop 22eb2d4 ; main c1abba0 en retrait. Transition proposée (sans force-push) : 1) qualifier la canonique (build+tests+recette) → 2) PR canonique→develop → 3) PR develop→main (remplace #3) → 4) main devient production stable ; la canonique reste la base de mission jusqu'à la prochaine release. Recherche Quant/Gamma conservées tant que l'archivage n'est pas qualifié.

## LOT 3 — Gouvernance
MES 1.0 consolidé dans AGENTS.md + GIT-WORKFLOW.md (contradictions historiques supprimées, SINGLE ENGINEER prime) : 1 développeur, 1 mission, Conventional Commits, tests obligatoires, DoD à 10 points (+ sauvegarde/rollback/validation réelle en production). Aucune nouvelle arborescence documentaire.

## LOT 4 — Protections proposées (NON activées, à valider opérateur)
Aucune protection actuelle sur main (API GitHub). Proposé : interdire force-push et suppression sur main/develop ; PR requise avant merge ; checks CI obligatoires (build+tests) ; PAS de revue obligatoire (1 seul développeur) ; protection des tags release si disponible. L'opérateur garde la validation finale.

## LOT 5 — CI
4 workflows existants (mother-ai-lab, mother-link, quant-core, sonic-lab) — aucun pipeline concurrent créé. Contrôles à consolider : build backend, build Desktop, tests unitaires/intégration, validation Docker Compose, contrats API, contrôle secrets, invariants Cloud (réseau Traefik `coolify`, identité des volumes, auth obligatoire, build Sonic embarqué, base Vite). Aucun test désactivé.

## LOT 6 — Versions
`components/super-ia/metadata.json` existe (name/description/capabilities) mais sans SHA/build — proposé : métadonnées build = version + SHA Git + date + canal (dev/recette/prod), générées au build, jamais déclarées à la main. Instances identifiées séparément : 3230 (prod, SHA inconnu — install non-Git), 3250 (recette = canonique 03bffcb), IONOS (dernier SHA connu 922c1f2). Aucun déploiement fait.

## LOT 7 — Documentation
Inventaire : AGENTS.md/GIT-WORKFLOW.md (canoniques, MAJ MES), docs/mother/* (BASELINE-01, GIT-SANITATION-01, MES-01, COORDINATION-ACTIVE), docs/mother-cloud/*, docs/migration/mother-os-v2/rapports (historiques, instantanés). Études profondes conservées ; doublons/contradictions gérés par la hiérarchie AGENTS.md > docs/mother > rapports historiques.

## Blocages restants
SHA de production 3230 non identifiable (install non-Git) ; PR #3/#4/#5/#7/#8 à décider ; protections GitHub à activer sur validation ; IONOS 922c1f2 non vérifiable sans accès.
