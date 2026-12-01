# MOTHER HIG — Human Interface Guidelines

## Références à étudier
- Nielsen : https://www.nngroup.com/articles/ten-usability-heuristics/ ; https://www.nngroup.com/articles/usability-heuristics-complex-applications/
- WCAG 2.2 : https://www.w3.org/TR/WCAG22/
- GNOME : https://developer.gnome.org/hig/
- Apple : https://developer.apple.com/design/human-interface-guidelines/
- VS Code : https://code.visualstudio.com/docs/getstarted/userinterface
- Obsidian : https://help.obsidian.md/
- Blender : https://docs.blender.org/manual/en/latest/interface/window_system/areas.html
- darktable : https://docs.darktable.org/
- Ableton : https://www.ableton.com/en/live-manual/12/live-concepts/
- OWASP : https://cheatsheetseries.owasp.org/
- Film et design : https://catalog.afi.com/ ; https://theasc.com/

Les références servent à guider l'étude, pas à affirmer une conformité déjà acquise. VS Code : palette et navigation ; Obsidian : notes et panneaux ; Blender : espaces spécialisés ; darktable : image centrale ; Ableton : transport et timeline ; GNOME : adaptation. Alien : identité visuelle, pas ergonomie normative.

## Règles
Visibilité de l'état réel, vocabulaire métier, contrôle utilisateur, annulation et restauration, cohérence, prévention des erreurs, reconnaissance plutôt que mémorisation, flexibilité, sobriété, erreurs explicables, assistance contextuelle. Le contenu domine. Une fonction principale par écran. Panneaux secondaires à la demande, rétractables et redimensionnables, disposition mémorisée par atelier. Aucun bouton fictif, aucun état inventé, aucun affaiblissement de la sécurité. Ne pas obliger l'opérateur à comprendre l'architecture interne.

## Design tokens proposés
Phosphore #80F5A4 ; lumière #C5E9C9 ; veille #4C7959 ; ambre #E4AB54 ; alarme #EA6860 ; cyan #83C5D8 ; carbone #080D0A ; circuit #17241B ; ivoire #DCE4DA. Vérifier les contrastes réels selon chaque couple ; le vert n'est pas le texte de lecture par défaut. Photo : gris neutre. Interface 13–14 px, document 16–18 px, interligne 1,5–1,7, police système/Inter, monospace technique (JetBrains Mono ou équivalent), échelle 4 px, barre 36–44 px. Ces valeurs sont des cibles internes, ajustables. Couleurs sémantiques + libellés, focus visible, contrastes WCAG AA (4,5:1 texte courant, 3:1 grand texte), navigation clavier, zoom 200 %, cibles 24 px CSS sauf exceptions, réduction des animations.

## Architecture d'interaction
Réutiliser AppShell, ActivityBar, WorkspaceLayout, ResizablePanel, CollapsibleSidebar, CompactToolbar, Inspector, StatusBar, CommandPalette, FocusMode, RecentItems, TaskProgress, ErrorState, EmptyState, SecurityState ou équivalents. Une seule bibliothèque commune. Ressources à gauche, contenu central, inspecteur à droite, timeline/pellicule facultative en bas. La barre d'activité peut se replier. Pas de doublons.

## Command Deck
Reprendre, créer, rechercher, communiquer avec Mother, naviguer. Derniers documents/projets réels, tâches en cours, disponibilité synthétique ; détails techniques dans System. Palette Ctrl+K ou raccourci cohérent. Aucun écran d'accueil bloquant. Racine Cloud vers Desktop si compatible.

## Document First
Lecture, édition, concentration ; explorateur redimensionnable, sommaire/propriétés/backlinks escamotables, fil d'Ariane compact, onglets, précédent/suivant, documents récents, recherche rapide, liens internes, raccourcis. Largeur 720/960/1200 px ou pleine largeur, police réglable, prévisualisation facultative, défilements indépendants. Markdown, tableaux larges défilables, code, images, PDF, listes, citations, cases, diagrammes, callouts Obsidian. HTML filtré, aucun script issu des notes. Ne pas modifier le coffre pour corriger le moteur.

## Qualification
800x600, 1366x768, 1920x1080, 2560x1440. Captures avant/après, surface utile horizontale et verticale, temps, interactions, erreurs et réussite. Mode concentration cible >=90 % de surface utile ; retour à la disposition précédente. Reprendre document 1 clic, créer note <=2 interactions, recherche 1 raccourci, atelier <=2 interactions, masquer panneau 1 action. Tests Chromium/Playwright et revue humaine. Ces seuils ne sont pas des prescriptions universelles des sources. Documenter les écarts.
