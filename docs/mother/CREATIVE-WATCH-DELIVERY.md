# CREATIVE & WATCH DELIVERY (2026-12-03) — branche feat/sonic-watch-delivery (base develop e5109e9)

## LOT 1–2 — SONIC STUDIO (terminé, livré)
- **Défaut réel corrigé** : `build-embedded.mjs` (base `/`) écrasait le dist et cassait les assets
  `/sonic/assets/*` → « Initialisation… » en prod. Fix : `emptyOutDir:false` + le serveur sert
  `sonic-engine.html` (assets inlinés, autonome) en priorité à `/sonic`, repli `index.html`.
- **Qualifié en recette (http://127.0.0.1:3270/sonic)** : statut « Audio running · code évalué »,
  bibliothèque chargée (Native V4, Sons, Percussions, Boucles, Rythmes, Samples, Effets,
  Transformations, Visuels — 10 fragments), PLAY/STOP/UNDO, **0 requête externe, 0 erreur**
  (seul 404 = favicon, cosmétique). Fonctionne aussi depuis HTTPS prod (`/sonic` 200).
- Captures : sonic-prod.png, sonic-prod-full.png, sonic-recette-3270.png.
- Prod actuelle (0f2a65c) à re-déployer par Beta pour bénéficier du fix (serve index.html cassé).

## LOT 3–5 — MOTHER WATCH (repris, qualifié)
- Moteur existant réutilisé (WatchEngine/WatchStore, routes /api/watch/*) — aucun second moteur.
- Tests réels (recette 3270) : ajout flux korben.info → refresh → **4 articles FR réels** ;
  re-refresh → **dédoublonnage OK** (0 ajouté, 4 ignorés) ; `preferFrench:true` par défaut ;
  recherche `?q=phishing` → 1 résultat ; filtres unread/favorites OK ; marquer lu/favori OK ;
  persistance SQLite (control home). Suite `mother-watch.test.mjs` : **9/9 pass**.
- UI Watch intégrée au Desktop (onglet Watch). Hors ligne : articles déjà en cache lisibles (store local).

## LOT 6 — Consolidation ThinkPad (état réel)
| Outil | Local | Distante | Hors ligne | Version |
|---|---|---|---|---|
| Mother Desktop | oui (recette 3270) | oui (prod /desktop/ 200) | oui | develop e5109e9 |
| Arcade | oui | oui (prod /arcade 200) | oui | 0f2a65c prod |
| Sonic Studio | oui (3270) | prod à re-déployer (fix branche) | oui (engine inliné) | branche feat/sonic-watch-delivery |
| Knowledge/Memory | oui | oui (schemaVersion 2) | lecture cache | develop |
| Mother Watch | oui (3270) | via Desktop | cache local | develop |

## Livraison
- SHA branche : voir git log -1. Recette : http://127.0.0.1:3270/ (desktop + sonic + watch).
- PR vers develop ouverte ; CI vérifiée ; Beta coordonne le déploiement Cloud (aucun déploiement IONOS autonome).
- Rollback : branche précédente / tag archive/*.
