# ACCESSIBILITY (NOSTROMO-01)

- Contrastes WCAG AA testés automatiquement (`tests/nostromo-tokens.test.mjs`) : texte ≥ 4,5:1, UI ≥ 3:1 sur la palette NOSTROMO.
- Couleur jamais seule vecteur : badges/libellés textuels partout (`StatusDot` + label).
- Focus clavier toujours visible (`--focus-ring`), navigation clavier complète (voir KEYBOARD-SHORTCUTS).
- `prefers-reduced-motion` + classe `.no-motion` : toutes les animations désactivées (vérifié en recette à 900×700).
- SVG : `role="img"` + `aria-label` ; composants vectoriels ont un équivalent textuel (pourcentage, libellé d'état).
- Voix : OFF par défaut, arrêt réel, aucune écoute micro.
- Thème neutre photo (`.theme-neutral`) pour ne pas teinter l'appréciation des images.
- Aucune ressource externe (police web/CDN) — test automatisé.
