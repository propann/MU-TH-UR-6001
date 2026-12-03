# Anomalies TypeScript préexistantes — note pour Gamma (2026-12-03)

Constatées lors de DESKTOP ACTIVATION 01 (`tsc --noEmit` sur `apps/mother-desktop`) :
**11 erreurs préexistantes**, sans impact sur le build (Vite/esbuild ne typecheck pas),
mais à corriger avant toute qualification `tsc` stricte. Aucune n'a été modifiée ici
(moteurs photographiques réservés à Gamma).

| Fichier | Ligne | Erreur | Piste |
|---|---|---|---|
| `src/Darkroom.tsx` | 101 | TS17001 attribut `style` dupliqué dans un JSX | fusionner en un seul objet `style` |
| `src/PhotoLab.tsx` | 63, 64 | TS2352 cast `RecipeOp` → `{factor}` / `{degrees}` | caster via `as unknown as …` ou typer `RecipeOp` correctement |
| `src/vector/Nostromo.tsx` | 69 | TS2339 `C.muted` inexistant sur la palette | ajouter `muted` à l'objet couleurs ou utiliser une clé existante |
| `src/vector/Nostromo.tsx` | 81, 92, 107, 118, … | TS2322 props SVG (`data-demo`, `title`) non reconnues | étendre le type des props ou retirer les attributs |
| `src/CommandDeck.tsx` | 46 | TS18048 `r.cpu` possiblement undefined | optional chaining `r.cpu?.loadavg` |

Hors périmètre Gamma : aucune. Ces fichiers ne bloquent ni le build ni la recette.
