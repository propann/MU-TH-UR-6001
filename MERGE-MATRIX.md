# MERGE-MATRIX — NOSTROMO-04C

Base candidate : `integration/nostromo-v2-unified` (depuis `feat/mother-nostromo-foundation` @ 560ff08 + NOSTROMO-04A).

## Famille Cloud (LOT 3)

| Source | Contenu | Action | Statut |
|---|---|---|---|
| `feat/fix-cloud-02` @ 5f27c99 | 18 commits propres : stack Coolify, gateway Caddy, correctif double CSP, opt-ins Host, garde-fou FUSE vault, install ThinkPad | opt-in `MOTHER_ALLOWED_HOSTS`/`MOTHER_ALLOW_NON_LOOPBACK` cherry-pické (07d00f0) ; `components/mother-cloud/` + `docs/mother-cloud/` intégrés | ✅ fait |
| CSP page blanche IONOS | `server.ts` /sonic possède déjà la CSP dédiée ; le Caddyfile gateway ne pose plus de CSP | vérifié, déjà présent | ✅ |
| `feat/mother-cloud-coolify` | ⊆ fix-cloud-02 (vérifié) | rien à faire | ✅ |
| `workstation/thinkpad-v2` | ⊆ fix-cloud-02 (vérifié) | rien à faire | ✅ |
| `feat/nostromo-infra-01` | API télémétrie réelle `/api/telemetry/*` | **non intégrée** : durcissement du contrat en attente (NOSTROMO-04A LOT 1) | ⏸️ |
| `feat/mother-private-cloud-study`, `integration/mother-cloud-rc2` | études / stack antérieure | référencées, non fusionnées | 📄 |

## Famille sécurité (LOT 4)

| Source | Contenu | Action | Statut |
|---|---|---|---|
| `feat/nostromo-02` | contrats télémétrie (déjà intégrés via 04A), V19 memory UX, docs LINK-SECURITY-01 | docs sécurité intégrées (6 fichiers) ; **V19 non fusionnée** (conflits lourds avec Command Deck/NOSTROMO qualifié — LOT 9 interdit toute dégradation) | ✅/⏸️ |
| `feat/link-security-01`, `feat/mother-memory-ux` | ⊆ nostromo-02 (vérifié) | rien à faire | ✅ |
| `feat/mother-tool-guard` | 7 commits uniques | préservée par tag `archive/feat-mother-tool-guard` | 🏷️ |

## Sonic (LOT 5)

`feat/sonic-lab-finition` : 81 commits propres vs develop, 110 fichiers signalés, mais le moteur `integrations/sonic-repl` est **identique** à la branche unifiée (Sonic V4, moteurs audio, tests, docs) — 1 seul fichier diffère (`tests/browser-audio.mjs`, 2 lignes). Aucune fusion aveugle : aucun apport unique. Branche préservée par tag `archive/feat-sonic-lab-finition`.

## Quant (LOT 6)

`research/quant-lab-v2`, `feat/eio-hyperliquid-recherche`, `feat/quant-trading-independant` : préservées telles quelles. Aucun bot actif modifié, aucun trading réel. Consolidation recherche à faire sans toucher aux processus Quant historiques.

## Historique (LOT 7)

Toutes les branches `feat/mother-v2-*`, `integration/*` (hors cloud), `fix/v2-*`, `workstation/pop-os-v2` sont des ancêtres stricts de la base (ahead=0) : archivables après accord opérateur, jalons déjà tagués (v2.0.0-rc.1, v2.0.0-rc.2).

## Conflits résolus

- `server.ts` : aucune perte — la version unifiée (routes Reader/Writer/Canvas/Graph/Library/Vault Doctor + CSP /sonic) est conservée ; seul l'opt-in Host de fix-cloud-02 a été ajouté proprement.
- `vault-manager.ts` : le garde-fou FUSE était déjà présent côté unifié.
- Aucune correction de sécurité supprimée.
