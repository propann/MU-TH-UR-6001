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
