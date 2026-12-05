# DESIGN-TOKENS (NOSTROMO-01 LOT 4)

Source unique : `components/super-ia/apps/mother-desktop/src/tokens.css`. Aucun autre fichier ne définit de couleurs.

## Palette

| Token | Valeur | Usage |
|---|---|---|
| `--phosphore` | #80F5A4 | accent principal, états nominaux |
| `--lumiere` | #C5E9C9 | texte principal |
| `--ambre` | #E4AB54 | warning, créativité |
| `--alarme` | #EA6860 | erreur, critique, hors ligne |
| `--cyan` | #83C5D8 | analyse, focus, information |
| `--carbone` | #080D0A | fond |
| `--circuit` | #17241B | panneaux |
| `--ivoire` | #DCE4DA | texte secondaire clair |

## Contrastes mesurés (WCAG 2.1, test automatisé `tests/nostromo-tokens.test.mjs`)

Tous les couples testés passent AA : phosphore/lumière/ivoire/alarme/cyan sur carbone ≥ 4.5:1 ; ambre ≥ 3:1 (UI/texte large) ; `--muted` (#7fa389) sur `--circuit` ≥ 4.5:1 (exigence stricte, pas seulement 3:1).

## Autres familles

- Typographie : pile monospace système (`ui-monospace…monospace`), tailles `--fs-xs..xl`.
- Épaisseurs `--bw-thin/bw/bw-thick`, espacements `--sp-1..6` (base 4 px), rayon `--radius`.
- États : `--focus-ring` (anneau cyan, toujours visible en `:focus-visible`).
- Motion : `--dur-fast/dur/dur-slow`, `--ease` ; désactivable via `prefers-reduced-motion` **et** classe `.no-motion`.
- `.theme-neutral` : thème gris neutre pour Photo Lab / Darkroom (les photos ne doivent pas être teintées).

## Règles

- La couleur n'est jamais le seul vecteur d'information (badges textuels, libellés d'état).
- Aucune police web, aucun CDN, aucun `@import` (test automatisé).
