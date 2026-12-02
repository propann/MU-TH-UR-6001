# NOSTROMO-05A — Autonomous Foundation

Base : `integration/nostromo-v2-unified` @ 6ac4f571. Date : 2026-12-01/02.

## LOT 1 — Nettoyage Git contrôlé

- Inventaire actualisé dans `BRANCH-INVENTORY.md` (60 branches distantes, 6 PR ouvertes détectées, 1 worktree).
- **Vague 1 préparée, NON exécutée** : 35 branches (chiffre corrigé, 2026-12-02) contenues dans `integration/nostromo-v2-unified`, sans PR ouverte, hors liste de conservation (Cloud, sécurité, Memory UX, Quant, Sonic, fondations). Chacune taguée `archive/<branche>` (42 tags archive au total, poussés). Liste exacte publiée dans BRANCH-INVENTORY.md — **suppression en attente de validation opérateur**. Aucun force-push.

## LOT 2 — Intégration Memory UX (V19)

- Cherry-pick de `ac76d0d` (V19 DOCUMENT FIRST) sur la branche unifiée ; seul conflit : `App.tsx`, résolu en **conservant Command Deck comme entrée par défaut** et en gardant le deep-link `?space=…` de V19.
- Apports intégrés : sidebar rétractable persistée, layout document-first, 3 modes, onglets, historique, parser callouts/tasks/italique, deep-links.
- Vérifié : 415/415 tests, build Vite OK, recette Chromium 3/3 (entrée = Command Deck, deep-link memory OK, sidebar OK). Command Deck non dégradé.

## LOT 3 — Autonomie fondamentale

- **Aucun accès Internet obligatoire** : audit — aucun CDN, aucune police externe, aucun fetch sortant au boot (fetchs uniquement vers 127.0.0.1 : Ollama, API interne).
- **Recette réseau réellement isolé** :
  - Serveur lancé dans un namespace réseau sans Internet (`unshare -rn`) : `/desktop`=200, 20 modules actifs, `/sonic`=200, voix Piper disponible, `https://example.com` bloqué (000).
  - Navigateur avec DNS externe bloqué (`--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1`) : UI rendue, API Memory répond, Sonic servi, **zéro requête externe**.
- **Stockage documentaire local versionné** : confirmé fonctionnel (`PUT /api/docs/file` → `/api/docs/versions` liste les versions horodatées, restore disponible). Aucun coffre Google Drive touché.
- Voix locale Piper embarquée côté serveur ; Sonic embarqué (`/sonic` servi localement).

## LOT 4 — Identité applicative (Mother CORE)

- SVG originaux (aucun élément du film Alien) dans `apps/mother-desktop/public/icons/` : `mother-core.svg` (512), `favicon.svg` (lié dans index.html, servi 200), `mother-core-mono.svg`, `mother-core-highcontrast.svg`, `icon-linux.svg`, `icon-windows.svg`. Palette tokens NOSTROMO (phosphore #80F5A4, carbone #080D0A, ambre #E4AB54).

## LOT 5 — Démarrage

- `BootSequence.tsx` : overlay vectoriel (logo CORE mono) listant 5 étapes **réellement exécutées** (identité, core /healthz, modules /api/modules, coffres /api/vaults, voix /api/speech/status). Disparaît dès règlement — aucune temporisation décorative. `prefers-reduced-motion` respecté (CSS). Voix de bienvenue non ajoutée (reste facultative via VoiceLab, OFF par défaut).
- Recette : overlay visible au lancement (5 étapes), disparu immédiatement après règlement, Command Deck rendu.

## LOT 6 — Qualification

- **415/415 tests PASS**, build TS + Vite OK, `git diff --check` OK.
- Services locaux intacts (3220/3230/8767/11434). Aucune branche supprimée. Aucun secret commité.

## Limites des capacités locales

- Chat IA nécessite Ollama local (11434) — sans lui, le chat est indisponible mais le reste de Mother fonctionne.
- Watch (RSS) nécessite Internet par définition — désactivé hors ligne, jamais bloquant.
- Télémétrie : contrats intégrés, aucune intégration réseau (durcissement en attente côté ThinkPad).

## Publication

- Commits sur `integration/nostromo-v2-unified`, poussés. Pas de nouvelle branche. Pas de merge main/develop.
