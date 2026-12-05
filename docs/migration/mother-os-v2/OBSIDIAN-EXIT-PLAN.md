# Plan de sortie d'Obsidian (P1 → P5)

Obsidian n'est plus l'interface principale de Mother V2 (décision opérateur). Les composants historiques sont conservés temporairement pour la transition ; **aucune nouvelle fonctionnalité dépendante d'Obsidian ne sera développée**.

## État actuel (branche `feat/mother-v2-memory`)

- **P1 fait** : dans V2, l'entrée LAN Obsidian (8765) est **désactivée par défaut** — `startWebServer({})` n'ouvre aucun port LAN ; l'activation explicite de compatibilité reste possible via `--obsidian-port` (test `mother-memory.test.mjs`). Le service historique sur 3210/8765 (clone obsidian-test, pid 533309) n'est ni arrêté ni modifié.
- L'instance de recette 3220 est isolée : `SUPERIA_HOME` + `SUPERIA_DOCS_ROOT` temporaires, aucun `AZOTH_VAULT_PATH`/`AZOTH_INBOX_PATH`.

## Phases

| Phase | Contenu | Prérequis | État |
|---|---|---|---|
| P1 | Entrée LAN Obsidian off par défaut dans V2, activation explicite conservée | — | ✅ fait |
| P2 | Retirer `--obsidian-port` de la CLI et `createObsidianEntry` de `server.ts` ; **garder `lan-auth.ts`** (réutilisé par le cockpit) | V07/V08 validés | à faire |
| P3 | Archiver `integrations/obsidian/*` (plugins superia-bridge, quant-trading), `scripts/*obsidian*`, `installer-panneau-obsidian.mjs` | plus aucun client Obsidian actif | à faire |
| P4 | Nettoyer `freqtrade/console` (`obsidian-reader.ts`, `api/obsidian.ts`) et la doc historique | revue docs | à faire |
| P5 | Supprimer `test_obsidian_migration.py` et `obsidian/profil-exemple` après migration des données | V08 + import validé | à faire |

## À conserver quoi qu'il arrive

- `lan-auth.ts` (Bearer, rotation, révocation SSE) — futur cockpit/gateway.
- Routes `/api/vault/*`, `/api/memory`, `/api/conversations` — reprises par Mother Memory.
- `/api/obsidian/token` — appairage loopback tant que la transition existe.
- `tests/test_obsidian_migration.py` — tant que les données n'ont pas migré.

## Migration des données (Phase E de V08)

Outil d'inventaire à blanc : `node components/super-ia/scripts/obsidian-inventory.mjs <coffre> [--json]` — compte notes, liens internes (et rompus), pièces jointes, dossiers, clés frontmatter, conflits de noms, fichiers non pris en charge. **Aucun import effectué** pendant V08 ; l'import réel se fera sur fixture d'abord, avec rapport, puis sur le vrai coffre après validation opérateur.

## Règles

Chaque phase = branche dédiée, 328 tests verts, recette Chromium, `git diff --check`, revue opérateur. Aucune suppression de données historiques sans accord explicite.
