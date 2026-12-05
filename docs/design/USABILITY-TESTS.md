# USABILITY-TESTS (NOSTROMO-01 — recette Chromium réelle, 3220)

## Résolutions HIG — 16/16 PASS (2026-12-01)

| Résolution | Command Deck | pas de débordement H | présence texte | nav clavier | chargement | heap JS | capture |
|---|---|---|---|---|---|---|---|
| 800×600 | ✅ | ✅ | ✅ | ✅ | 4211 ms | 2,0 Mo | `deck-800x600.png` |
| 1366×768 | ✅ | ✅ | ✅ | ✅ | 4210 ms | 2,0 Mo | `deck-1366x768.png` |
| 1920×1080 | ✅ | ✅ | ✅ | ✅ | 4208 ms | 2,1 Mo | `deck-1920x1080.png` |
| 2560×1440 | ✅ | ✅ | ✅ | ✅ | 4212 ms | 2,1 Mo | `deck-2560x1440.png` |

## Autres recettes (3220)

- LOT 9 NOSTROMO : 25/25 PASS (3 résolutions + reduced-motion 900×700, palette Ctrl+K, exécution clavier, nav ↑/↓).
- V17 Creative Lab : API 9/9, UI 13/13. V16 Darkroom : API 10/10, UI 9/9. Ateliers généraux : 23/23.

## Seuils HIG (cibles internes, pas des prescriptions des sources)

Reprendre document en 1 clic ✅ (bouton Reprendre) ; créer ≤ 2 interactions ; recherche 1 raccourci (Ctrl+K → Rechercher) ; atelier ≤ 2 interactions (nav directe). Écarts documentés : le mode concentration plein écran par atelier n'est pas encore livré (prévu, non annoncé comme fait).

## Persistance / rollback (3230)

Arrêt propre ✅, redémarrage via lanceur ✅, rollback depuis `.bak-*` testé (200 OK) puis restauration version courante ✅, données préservées (719 documents).
