# Mother Design System (V07)

Identité graphique du cockpit Mother Desktop. Aucune ressource externe : pas de CDN, pas de police web, pas de télémétrie.

## Inspiration

Terminaux industriels / Nostromo : fond quasi noir, vert phosphore désaturé, typographie monospace, composants compacts, navigation latérale fixe. Thème neutre afin de ne pas parasiter les futurs ateliers photographiques (Photo Lab, Darkroom).

## Tokens (`apps/mother-desktop/src/styles.css`)

| Token | Valeur | Usage |
|---|---|---|
| `--bg` | `#030604` | fond principal |
| `--panel` | `#081009` | panneaux |
| `--line` | `#123322` | bordures |
| `--green` | `#3dff7f` | accents phosphore |
| `--green-dim` | `#1d7a44` | texte secondaire |
| `--err` | `#ff5d5d` | erreurs |
| `--font` | pile monospace système | aucune police externe |

Règles : pas d'animations décoratives, pas de textes purement esthétiques, états lisibles en un coup d'œil (badges `ok` / `err` / `planned` / `active`).

## Composants

- `aside.side` : marque `MOTHER // OS` + `nav.nav` (14 espaces, pastille d'état par module : `on` = actif, `planned` = planifié).
- `main.content` : un seul espace à la fois ; les modules non implémentés rendent un panneau « planned » explicite, jamais une simulation.
- `badge` : EN LIGNE / HORS LIGNE / localOnly / active / planned.
- `msg.user` / `msg.assistant` : conversation, métadonnées SSE affichées en `meta`.
- `error` : les erreurs réelles du serveur sont affichées telles quelles.

## Accessibilité et compacité

Boutons avec libellés explicites (`Envoyer`, `■ Stop`, `↻ Actualiser`, `Appliquer`), raccourcis clavier natifs du navigateur conservés, contraste vert sombre suffisant sur fond noir.
