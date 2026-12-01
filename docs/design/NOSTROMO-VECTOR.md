# NOSTROMO-VECTOR (LOT 3)

Bibliothèque SVG native React : `apps/mother-desktop/src/vector/Nostromo.tsx`. Aucune bibliothèque graphique externe.

| Composant | Données requises | Usage |
|---|---|---|
| `StatusDot` | `state`, `label` | pastille + libellé (état de présence, modules) |
| `Gauge` | `value` 0..1 | jauges (charge, progression) |
| `Sparkline` | `data: number[]` réel | courbe de charge, télémétrie |
| `Histogram` | `bins: number[]` réel | histogrammes photo |
| `Scope` | `samples: number[]` réel | oscilloscope (flux, audio) |
| `MachineGlyph` | `id`, `state`, `loadPct` | nœuds Mother Connect |
| `ServiceGlyph` | `label`, `ok` | services |
| `Connector` | `from/to/active` | schéma réseau |
| `Progress` | `value` | progression avec % textuel |
| `CapabilityCard` | `name/available/detail` | carte de capacité réelle |

Règles : composants **data-driven** (données réelles en props) ; la prop `demo` marque explicitement tout rendu de démonstration (`data-demo` + title « DÉMONSTRATION — données fictives »). Accessibilité : `role="img"` + `aria-label` sur chaque visuel.
