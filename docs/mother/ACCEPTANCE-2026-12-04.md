# Matrice de qualification fonctionnelle — Alpha (2026-12-04)

Base : develop `fcc87c2` · prod 3230 (SHA servi fcc87c26) · recette 3250 (isolée).

| Application | État | Preuves réelles |
|---|---|---|
| **Sonic Studio** | Fonctionnelle (audio local non mesurable en headless) | Pattern 3 partitions compilée (status UPDATE, 0 erreur), PLAY→STOP OK, bibliothèque/catégories présentes, sauvegarde + réouverture composition OK (Musique/*.md, pattern relu). **Signal audio réel mesuré en CI** (sonic-lab check SUCCESS : peak > 0.001 dans iframe). Volume/effets via `.gain()/.delay()`, tempo via cps dans le pattern. |
| **Mother Watch** | Fonctionnelle | Refresh réel (Korben : 10 articles, dédup « skipped 4 »), recherche q=ia 4 résultats, filtres state/feed OK, favori + archive OK, **persistance après redémarrage OK** (archivé conservé). Feed local 127.0.0.1:18990 refusé (ports 80/443 uniquement — sécurité by design). |
| **Knowledge Studio** (coffre recette isolé) | Fonctionnelle | Création/modification note OK, recherche OK, graphe 438 nœuds, wikilinks OK, **Canvas corrigé** (voir défaut ci-dessous) : créer/modifier/réouvrir OK, historique versions OK, restauration version OK. |
| **AI Lab** | Fonctionnelle (local) | mother-qwen3 → « 4 » exact, engineer → code fib réel, **66,7 tok/s** (GPU), nœuds: Pop!_OS online 7 modèles. Historique/annulation côté UI (AbortController). Moteur distant Gamma non enregistré dans /api/ai/nodes (ping Tailscale OK mais worker non appairé). Aucun nouveau modèle installé. |

## Défaut corrigé (petit, non destructif)

- **Canvas inécrivable** : `document-store.save()` refusait tout non-`.md` → création de `.canvas`
  impossible depuis le Desktop. Corrigé : `.canvas` accepté (commit suivant). 462/462 tests après correction.

## Défauts documentés pour missions suivantes (non corrigés ici)

- **TIFF16** : `writeTiff16` échoue (« Buffer 16 bits de taille invalide ») sur raw-develop+export tiff — réservé Gamma.
- **CR2 fixture** structure-seule (pas de pixels capteur) — raw-develop NEF OK, CR3 partiel.
- **Audio headless local** : AudioContext suspendu sans gesture en headless snap Chromium — preuve audio via CI uniquement.
- **Watch** : filtre `category=ia` renvoie 0 sur les items Korben (catégorie du feed différente) — à vérifier côté UI.
- **Arcade V2** non touché (réservé Gamma-02).

## Préservation

18 entrées utilisateur intactes · coffre réel non modifié · aucune photo déplacée · IONOS non modifié · recettes 3230/3250 accessibles.
