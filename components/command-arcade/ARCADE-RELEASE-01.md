# ARCADE-RELEASE-01 — Finalisation Mother Arcade (2026-12-03)

Branche : `feat/arcade-release-01` (base `develop` @ 71baaa3). Machine : ThinkPad Pop!_OS (Vibe Alpha).
SHA exécuté en recette : 71baaa3 (build-info super-ia 71baaa3fa0aa).

## LOT 0 — Coordination Git
- develop @ 71baaa3 vérifié ; branches Arcade : seule `feat/mother-command-arcade` (déjà intégrée).
- `components/command-arcade` présent dans develop. Aucune branche existante adaptée → création
  de `feat/arcade-release-01` (autorisée). Périmètres Beta/Gamma non touchés.

## LOT 1 — Audit
- 4 jeux : ArcadeDefenseGame (vaisseau, 10 niveaux), MuscleMemoryDrill (commandes),
  ShortcutTrainer (raccourcis), DeckPicker ; + ScenarioLab (missions TSSR).
- Moteur : React/Vite autonome, 100 % hors ligne (12 MP3 embarqués, 0 requête externe constaté).
- Intégration Desktop : onglet « Command Arcade » (iframe sandboxée) + route `/arcade` servie par le
  core (DESKTOP-RESTORE-02). Build dist 2,8 Mo. Typecheck OK. Tests catalogue présents.
- Travaux historiques : ARCADE-02/03 déjà intégrés ; aucun non intégré identifié.

## LOT 2 — Jeux (testés réellement en Chromium headless)
- Chargement : root rendu, **0 erreur navigateur, 0 requête externe** (hors ligne OK).
- Navigation : Bibliothèque / Arcade / Entraînement / Missions / Joueur / Réglages — tous rendus.
- Arcade : lancement « Décoller (Niveau 1) » OK, HUD réel (Bouclier 100 %, Niveau 1/10, Score 0),
  saisie clavier sans erreur. Captures : arcade-home.png, arcade-play.png.
- Anomalie constatée : le harnais `tests/arcade-recette.mjs` échoue (timeout #root) car il spawne
  Chromium en headless legacy sans serveur preview — harness à corriger, pas l'app (l'app rend
  correctement via preview + puppeteer).

## LOT 3 — Interface Arcade
- Onglet Command Arcade dans Mother Desktop + route `/arcade` (200, titre « MOTHER Command Arcade »).
- Thèmes Debian/Kali/NOSTROMO persistés (localStorage), identité Nostromo conservée.

## LOT 4 — Scénarios
- A local : recette core sur port 3260 (develop @ 71baaa3) → `/arcade` 200. **URL : http://127.0.0.1:3260/arcade**
- B distant : `/arcade` 404 en production cloud (922c1f2, route ajoutée après) — sera servi au
  prochain déploiement depuis develop/canonique. Le jeu s'exécute dans le navigateur client (SPA
  statique, aucun backend requis).
- C hors ligne : 0 requête externe au chargement (CDP network), MP3 embarqués, profils persistés.
- Persistance : scores/préférences en localStorage (Fiche Joueur Niv. 1 conservée entre sessions).

## LOT 5 — Gestionnaire d'applications (étude, aucune implémentation)
- Existant : ModuleRegistry (ModuleDescriptor V05 : id/state/capabilities/permissions/dependencies/health),
  registre de capacités V06 (MachineDescriptor : ressources, state, load), Mother Link (mTLS),
  installateurs, packaging Desktop.
- Extension proposée (compatible, sans second registre) : ajouter à `ModuleDescriptor` un champ
  `deployment` optionnel `{ local: boolean, remote: boolean, offline: boolean, platforms: string[],
  resources: {...}, installedVersion?: string, serviceState?: string }` — Arcade le déclare
  `{ local: true, remote: true (SPA statique servi same-origin), offline: true }`.

## LOT 6 — Qualification
- Chromium réel : tous les écrans navigués, jeu lancé, 0 pageerror, 0 requête externe.
- Captures réelles : arcade-home.png, arcade-play.png, arcade-recette-3260.png.

## LOT 7 — Livraison
- Jeux opérationnels : 4 jeux + scénarios. Défaut : harnais de test legacy à corriger.
- URL recette : http://127.0.0.1:3260/arcade (port 3260, isolé). SHA : 71baaa3.
- Limites hors ligne : aucune pour les jeux locaux ; synchro ultérieure possible des scores (localStorage).
- PR vers develop ouverte (voir lien), merge soumis à validation.

## ARCADE-RELEASE-02 (2026-12-03, même branche)
- Harnais réparé : `tests/arcade-recette.mjs` (headless=new + strip préfixe `/arcade/` du serveur de test) → **12/12 checks OK** (hors ligne 0 requête externe, profils, audio réel AudioContext running, patterns Strudel, STOP/reprise).
- Tests réels des jeux : défense lancée (HUD Bouclier/Niveau/Score), pause OK, redémarrage OK ; drill lancé ; **persistance localStorage vérifiée après reload** (9 clés identiques) ; **cold start hors ligne OK** (réseau bloqué, root rendu) ; 0 erreur navigateur.
- Build embarqué Desktop : `/arcade` servi 200 par le core (recette 3260 conservée : http://127.0.0.1:3260/arcade).
- CI PR #16 : GitGuardian pass.
- Étude architecture hybride : docs/mother/ARCHITECTURE-APPLICATIVE-HYBRIDE.md (contrat `deployment` sur ModuleDescriptor, cas d'usage, maquette, plan progressif).
