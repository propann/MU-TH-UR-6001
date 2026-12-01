# COMPONENT-INVENTORY (NOSTROMO-01)

`apps/mother-desktop/src/` — inventaire réel.

| Composant | Rôle | Données |
|---|---|---|
| `App.tsx` | AppShell : nav par familles (MOTHER/KNOWLEDGE/CREATIVE/ENGINEERING/SYSTEM), nav clavier ↑/↓, espaces | modules |
| `CommandDeck.tsx` | page d'entrée (LOT 5) | health, modules, docs/recent, projets, connect, system/overview |
| `vector/Nostromo.tsx` | bibliothèque SVG native (10 composants) | props réelles, `demo` explicite |
| `presence.ts` | moteur de présentation (LOT 6) | backend uniquement |
| `tokens.css` | source unique des tokens (LOT 4) | — |
| `Memory/Reader/Writer/Graph/Library/Canvas/Watch/PhotoLab/Darkroom/CreativeLab/Connect.tsx` | ateliers | APIs réelles |
| `api.ts` | client HTTP + SSE chat | — |

Pas de doublons de composants concurrents. Ateliers non prêts = écran « planned » explicite.
