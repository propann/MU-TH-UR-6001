# MOTHER OS — Command Arcade V2 / Network Rescue

Date : 2026-12-03. Base : integration/nostromo-v2-unified. Branche mission : `fix/command-arcade-layout`.

## GAMMA-02 — ARCADE CENTER V2 (réalisé sur fix/command-arcade-layout)

### LOT 01 — Mother Arcade Center : FONCTIONNEL
- Sélecteur 2x2 (`src/arcade/ArcadeCenter.tsx` + registre `src/arcade/systems.ts`) : 01 Command Arcade (disponible), 02 Network Rescue, 03 Game Boy/GBC, 04 GBA (planifiés, clairement signalés, aucune simulation).
- Navigation clavier (flèches + Entrée) et souris ; un seul système actif à la fois ; retour au sélecteur avec arrêt propre des boucles (rAF), du clavier et du son (musique + effets).
- Structure extensible : ajouter une entrée au registre suffit pour une nouvelle tuile.

### LOT 02 — Séparation des deux jeux : FONCTIONNEL
- Navigation de Command Arcade réduite à Bibliothèque / Arcade / Réglages (+ Fiche Joueur) ; **Entraînement, Missions et Logs retirés de la navigation**.
- Inventaire isolé pour Network Rescue (préservé, non détruit, non dupliqué) :
  - `src/scenarios/ScenarioLab.tsx` + `src/catalog/parcours.ts` — scénarios de dépannage pas-à-pas (étapes, commandes attendues, sorties simulées, explications) ;
  - `src/games/MuscleMemoryDrill.tsx`, `src/games/ShortcutTrainer.tsx` — moteurs de frappe guidée réutilisables pour les terminaux simulés ;
  - `src/engine/types.ts` (`TssrScenario`, `ScenarioStep`), `deckSelection.ts` (sélection de familles) ;
  - catalogue commun `src/catalog/` partagé sans coupler les moteurs.
- Point d'entrée indépendant prévu : tuile 02 + namespace de persistance `mother.rescue.`. Moteur non développé pendant GAMMA-02.

### LOT 03 — Command Arcade V2 interface : FONCTIONNEL
- HUD supérieur compact (score, combo, précision, bouclier) ; zone de combat centrale maximale **sans défilement** ; NEXT COMMANDS à droite ; saisie en bas ; lecteur musical compact ; retour Mother Arcade Center (HUD, écran titre, overlay pause).
- Bandeaux/titres redondants et textes techniques d'intégration retirés ; descriptions pédagogiques conservées sur les cartes ; thèmes Debian/Kali/NOSTROMO et 12 musiques conservés.

### LOT 04 — File NEXT : FONCTIONNEL
- `src/engine/nextQueue.ts` : file unique consommée par le spawn réel ; 5 visibles par défaut, réglable 0–5 (Réglages) ; commande + description ; ordre d'aperçu = ordre de spawn ; aucune consommation en pause ; aucun double tirage ; reset au restart/niveau/catégorie ; règles de score inchangées. Tests : `npm run test:engine` (7/7).
- Les commandes restent du texte de jeu, jamais exécutées.

### LOT 05 — Préparation émulation : PRÉPARÉ (étude)
- `docs/mother/ARCADE-EMULATION-STUDY-01.md` : comparaison SameBoy / binjgb / gambatte / Emulicious / Gearboy (GB/GBC) et mGBA / nanoBoyAdvance / SkyEmu / VBA-M (GBA) ; faisabilité d'un moteur partagé (mGBA couvre GB+GBC+GBA, MPL-2.0) avec deux interfaces distinctes ; contrat commun (loadRom/start/pause/resume/restart/stop/setVolume/configureInput/save/restore). Aucun moteur choisi ni intégré. ROM/BIOS/sauvegardes uniquement sur les machines personnelles ; rien sur IONOS ; rien dans Git.

### LOT 06 — Network Rescue : PLANIFIÉ (feuille de route)
### LOT 07 — Qualification : FONCTIONNEL (voir § Recette ci-dessous)
### LOT 08 — Documentation : FONCTIONNEL (ce fichier + README + étude)

## NETWORK-01 — Network Rescue (architecture prévue, non développée)

- Cartographie réseau interactive : postes, serveurs, switches, routeurs, liens et états.
- Terminaux simulés Linux, Windows et Cisco (réutilisation des moteurs de frappe isolés).
- Pannes : DHCP, DNS, IPv4, VLAN, routage ; services, permissions et journaux.
- Objectifs de mission, validation par **état final de l'infrastructure**, débriefing pédagogique.
- **Aucune commande réelle exécutée sur l'hôte** : état réseau déterministe simulé, seules les actions du joueur modifient cet état.
- Premier futur scénario : diagnostic et réparation d'une configuration IPv4 incorrecte (MVP avec tests réussite/échec/reset/persistance).
- Ressources préservées : voir inventaire LOT 02 ci-dessus.

## ARCADE-01 à ARCADE-04 (historique, réalisés avant GAMMA-02)

- ARCADE-01 : intégration desktop (iframe `/arcade`, healthz texte/JSON) — correction 8e4bffa.
- ARCADE-02 : interface du jeu — base reprise et finalisée en GAMMA-02 LOT 03.
- ARCADE-03 : file NEXT — réalisé en GAMMA-02 LOT 04.
- ARCADE-04 : recette — harness `tests/arcade-recette.mjs` mis à jour pour V2.

## Recette GAMMA-02 (2026-12-03, branche fix/command-arcade-layout)

- `npm run typecheck` : OK. `npm test` : catalogue 650 commandes / 105 raccourcis 0 défaut + moteur NEXT 7/7.
- `npm run build` : OK (dist autonome, 12 MP3 embarqués).
- Recette autonome : `npm run dev` → **http://localhost:5180/arcade/** (port 5180, conservée accessible).
- Harnais navigateur exécuté avec Microsoft Edge headless (`CHROME_BIN="C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"`) : **24/24 vérifications PASS à 1366×768 et 1920×1080**, 0 requête externe (hors ligne) — sélecteur 2×2, lancement clavier (Entrée) et souris, file NEXT 5 commandes avec descriptions, aucun défilement en partie (scrollHeight == viewport), frappe clavier, pause Échap, retour au sélecteur avec arrêt du son (isPlaying=false), navigation réduite (Entraînement/Missions/Logs retirés).
- Captures : `docs/captures/gamma-02-arcade-center/` (sélecteur + 3 entrées planifiées + jeu en action, 2 résolutions).
- Convergence : PR #43 fusionnée dans `develop` (04e3f81). Merge `origin/develop` réalisé dans un worktree indépendant (093c010) : seul conflit `App.tsx`, résolu en faveur de la V2 (les ajustements develop n'étaient que des largeurs supersédées) ; corrections Desktop PR #43 et travaux photo PR #44 préservés. Tests relancés après convergence : typecheck OK, catalogue 650/105 0 défaut, NEXT 7/7, build OK.
- Intégration Desktop vérifiée : `tests/desktop-integration-check.mjs` contre l'origine réelle servie par Mother (7/7 — sélecteur, hors ligne, clavier, NEXT, pas de défilement dans la fenêtre iframe 1366×816, son actif puis arrêté au retour). Note : l'instance 3210 préexistante sert une copie mp3 ancienne/illisible par Edge headless (NotSupportedError) — artefact de cette instance, pas du build (le dist de la branche joue les 12 MP3, prouvé en recette isolée).
- Recette : http://localhost:5180/arcade/ maintenue accessible.
- Publication : branche `fix/command-arcade-layout` poussée, PR ouverte vers `develop` (non fusionnée).
- Limites connues : Network Rescue et émulateurs non développés (planifiés, par conception).

## Limites et règles

Aucune fusion sans validation opérateur. Pas de modification IONOS, Mother Link, Ollama, ni du chantier photographique Gamma-01. Aucun nouveau framework. Coordination avec Alpha pour l'intégration finale dans Mother Desktop.
