# RELEASE-CANDIDATE-CHECKLIST — v2.0.0-rc.1 (2026-11-30)

## ✅ Qualifications passées
- [x] 353/353 tests Super IA (`node --test tests/*.test.mjs`)
- [x] Build `tsc` + build Vite/React + `go vet`/`go test`/cross-builds Go
- [x] Smokes Chromium : browser, memory, vault + recette live Memory/Watch — ALL PASS
- [x] `git diff --check` propre
- [x] Audit secrets : aucun secret réel tracé ; `distributions/` et clés privées gitignorés
- [x] Manifeste `release.json` : signature ed25519 VALIDE (clé épinglée `release.pub`) ; sha256 des 2 .deb conformes
- [x] Artefacts présents : `mother-os_2.0.0-local_amd64.deb` (sha256 `91379235…a5665`), `mother-os_2.0.0-local_arm64.deb` (`14b84762…026d`), `mother-os_2.0.0-local_windows-amd64.zip` (`b330009a…0a47`)
- [x] Publication : `feat/mother-v2-installer-qualification`, `feat/mother-v2-first-contact`, `integration/mother-os-v2` poussées (pas de force) ; toutes les branches V2 sont des ancêtres de l'intégration
- [x] Tag annoté `v2.0.0-rc.1` créé et poussé
- [x] Coffre réel monté lecture seule (3220/3230), écriture 403, intégrité sha256 prouvée
- [x] Workflows GitHub Actions inspectés (mother-ai-lab, mother-link, quant-core, sonic-lab : audit dépendances + préflight sécurité) — **exécution réelle à vérifier dans l'onglet Actions après push**

## ⚠️ Restes à faire (hors RC1)
- [ ] Exécution GitHub Actions constatée (état réel côté GitHub)
- [ ] Installation systemd réelle sur le ThinkPad (commandes sudo opérateur, `THINKPAD-INSTALL-COMMANDS.sh`)
- [ ] Refresh réel des flux RSS (validation réseau opérateur)
- [ ] Test après redémarrage physique du ThinkPad
- [ ] Déploiement autres machines (Xeon, Windows, Raspberry Pi) — kits prêts
- [ ] LOT 4 Gateway, V14-V17 (planned)
- [ ] Ne PAS déclarer v2.0.0 stable ; ne PAS merger main/develop
