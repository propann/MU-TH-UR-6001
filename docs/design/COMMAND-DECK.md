# COMMAND-DECK (LOT 5)

Page d'entrée de Mother Desktop (`CommandDeck.tsx`, espace **MOTHER → Command Deck**, espace par défaut).

## Fonctions prioritaires

- **Reprendre** le dernier document (depuis `/api/docs/recent`).
- **Rechercher** (→ Memory), **Créer** (→ Memory).
- **Communiquer avec Mother** : champ dominant et compact (Entrée = envoyer, vers le Chat local).
- **Ateliers** : palette de commandes **Ctrl+K**, navigation clavier (↑/↓/Entrée/Échap).

## Panneaux latéraux (données réelles)

- Derniers documents (`/api/docs/recent`), derniers projets Creative Lab, état des connexions (health, Ollama, machines appairées), jauge de charge CPU (sparkline de `/api/system/overview`).
- Indicateur vectoriel de présence (dérivé du backend, LOT 6).
- Diagnostics détaillés restent dans **SYSTEM → Diagnostics**.

Aucun faux indicateur, aucun écran bloquant.

## V2 (NOSTROMO-03)

- Champ de communication dominant (textarea 2 lignes, Entrée = envoyer) ; boutons Reprendre / Rechercher / Créer / Ateliers (Ctrl+K).
- 10 derniers documents, 8 derniers projets, état des connexions réel + jauge charge CPU + sparkline.
- Bandeau système réel en bas : version, SHA/mode paquet, Node, uptime, nb de modèles locaux.
- Sélecteur de mode de présence (immersif/discret/statique/silence) + `PresenceIndicator` vectoriel.
- Recette HIG : 16/16 (4 résolutions) ; scénarios : 15/15 (ouverture 4,2 s, heap 2,9 Mo).
