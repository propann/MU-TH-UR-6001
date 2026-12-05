# HOME BASE ALPHA — checkpoint 2026-12-03

Mission : OPERATION HOME BASE — station ALPHA (Xeon / RTX 3060 Ti 8 Go / Pop!_OS, Tailscale 100.67.97.17, nom `mother-alpha`).

## État installé

- SHA installé (production locale 3230) : `5418e20` (develop, merge PR #36).
- Backup pré-mise à jour : `~/.local/share/mother-pop-os/lib.bak-1796315553` (rollback = restaurer ce dossier).
- Commande de lancement : `~/.local/bin/mother-start.sh` (process géré, ne pas relancer en nohup).
- URL : http://127.0.0.1:3230/desktop — healthz 200 avec `build.sha=5418e20`.
- Lanceur desktop + autostart présents. Données `var/lib/mother` préservées. Arrêt/relance propre vérifié.
- Recette 3250 : build `521f101` depuis clone develop, home isolé `~/.local/share/mother-restore-home`, Chromium CDP 9222.

## Phases

- PHASE 01 — Synchro : develop `5418e20`, 444/444 tests node, build OK, CI 9/9. PR ouvertes conservées : #3, #4, #7. 22 entrées utilisateur intactes.
- PHASE 02 — Install 3230 : OK (voir ci-dessus).
- PHASE 03 — Qualification 3230 : 20 modules actifs ; docs search, watch (preferFrench), assets OK ; Desktop/Sonic/Arcade/Compose accessibles ; Quant dashboards 8787 (LAN) et 8766 (loopback) = 200.
- PHASE 04 — Moteur IA : Ollama loopback 11434, 7 modèles ; inférence réelle mother-qwen3 → 65,7 tok/s (GPU RTX 3060 Ti) ; embeddings embeddinggemma 768d ; mother-link mTLS sur 8767 OK (`/v1/gpu` avec identité `~/.config/mother-link/identity/`). 8766 conservé pour Quant. 8899 fermé. Inférence distante vers Gamma bloquée (Gamma hors ligne / aucun port).
- PHASE 05 — Memory : transfert Taildrop reçu (`/tmp/taildrop-inbox/`, bundles extraits dans `/tmp/gamma-transfer/`). Coffre Gamma 861/861 SHA256 OK. Coffre canonique construit : `~/.local/share/mother-restore-home/vaults/coffre-canonique` = Gamma + 48 fichiers uniques Beta, 1488 fichiers, manifeste canonique 1028/1028 OK. Monté en read-only dans la recette 3250 (`vault-b534cc1d42a9`), 909 fichiers indexés, arbre racine 29 entrées, recherche fonctionnelle. **Aucune migration IONOS (autorisation distincte requise).**
- PHASE 06 — Centre d'intégration : inventaire fait, voir ci-dessous.

## Inventaire branches distantes (12)

| Branche | SHA | État |
|---|---|---|
| main | c1abba00 | production, intouchable |
| develop | 5418e20 | base officielle, CI 9/9 |
| integration/nostromo-v2-unified | 3ab2b6b | branche de travail courante |
| docs/mother-coordination-2026-12-02 | 8ee514c0 | documentaire |
| feat/cloud-canonical-desktop | 6e4badb4 | historique |
| feat/cloud-coolify-autonomy | 06904625 | historique (Compose écarté, invariants) |
| feat/eio-hyperliquid-recherche | d4ffeba3 | recherche |
| feat/mother-tool-guard | 28c048a0 | PR #7 ouverte |
| feat/quant-trading-independant | 7783f211 | Quant, préservé |
| feat/sonic-lab-finition | 19ba50b8 | PR #4 ouverte, non fusionnée |
| fix/arcade-uat-02 | e1f01ca1 | correctif Arcade (uat-01 déjà intégré via PR #32) |
| research/mother-v2-vision | 2948e885 | recherche, préservée |

131 tags distants (archives). PR ouvertes : #3, #4, #7.

## Blocages restants

- Gamma hors ligne : aucune inférence distante Alpha→Gamma testable.
- Déploiement IONOS : côté opérateur / Beta.
- Bascule Memory IONOS : soumise à autorisation distincte.
- 22 entrées utilisateur locales non commitées (préservées telles quelles).
