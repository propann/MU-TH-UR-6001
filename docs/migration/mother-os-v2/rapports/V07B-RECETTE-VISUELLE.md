# Rapport V07B — Recette visuelle Mother Desktop

## Instance de recette

- **Adresse** : http://127.0.0.1:3220/desktop (boucle locale uniquement)
- **PID OS** : 843986 — processus géré `process-8b479d12bb9d-5e034b89c85a670938e7b295`
- **Home isolé** : `SUPERIA_HOME=/tmp/mother-v2-recette/home` (config, données, stockage de test séparés ; aucune donnée de production)
- **Journal** : `/tmp/mother-v2-recette/serveur.log` — aucune entrée LAN 8765 ouverte par cette instance (vérifié `ss -tlnp` : 8765 reste sur le service actif pid 533309, inchangé ; 3210 idem)
- **Commande de démarrage** :
  ```bash
  cd components/super-ia && SUPERIA_HOME=/tmp/mother-v2-recette/home node dist/index.js web serve --port 3220 --host 127.0.0.1
  ```
- **Commande d'arrêt** : `kill 843986` (ou `Ctrl+C` sur le terminal du processus)

## Vérifications effectuées

- `/healthz` → `{ok:true, localOnly:true}` ; `/desktop` → 200 `text/html` ; assets servis ; `/api/modules` → 17 modules (12 active, 5 planned) ; traversée `--path-as-is /desktop/../../etc/passwd` → 404.
- Captures Chromium (CDP) : 1920x1080, 1280x900, 800x600, chat, module planned, Mother Link, Settings — dans `/tmp/mother-v2-recette/captures/`.

## Recette graphique

| Critère | Résultat |
|---|---|
| Lisibilité | OK — mono 14px, contraste vert sombre sur noir (`rgb(201,245,214)` sur `rgb(3,6,4)`) |
| Densité | OK — tableau 17 modules compact, badges lisibles |
| Navigation | OK à ≥1280px — 14 espaces, pastille d'état, actif surligné |
| Chat | OK — sélecteur de modèle réel (`eye-qwen2.5-vl-7b-q4km`), envoi, état « LE MODÈLE LOCAL PRÉPARE SA RÉPONSE… », indice clavier Entrée/Maj+Entrée |
| Cohérence couleurs | OK — phosphore `#3dff7f`, ambre pour planned, rouge pour erreur |
| Ergonomie clavier | Entrée envoie, Maj+Entrée saut de ligne (placeholder explicite) |
| Résolutions | **Défaut constaté à 800x600** (voir ci-dessous) ; 1280x900 et 1920x1080 conformes, aucun débordement horizontal |
| Modules indisponibles | OK — panneau « Module en état « planned » — aucune fonctionnalité simulée », pastille ambre dans la nav |

## Findings pour l'opérateur

1. **Responsive 800px** : le media query `max-width: 800px` (`styles.css:95`) passe en une colonne mais laisse la sidebar en pleine hauteur → le contenu est sous la ligne de flottaison à 800x600. Proposition : sidebar compacte horizontale en haut à faible largeur.
2. **Settings** : le texte mentionne « 127.0.0.1:3210 » en dur ; sur une instance de recette (3220) l'adresse affichée est celle par défaut. Proposition : lire l'origine courante (`location.host`).
3. Aucun contenu fictif affiché ; modules planned clairement identifiés.

## Contraintes respectées

Pas de seconde entrée LAN, pas de modification des services actifs, modèles locaux uniquement, aucune donnée personnelle, aucun déploiement, aucun push. V08 non démarré.
