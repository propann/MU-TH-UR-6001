# COMMAND HERO RELEASE (2026-12-03) — branche feat/arcade-release-01

## LOT 1 — Jeu retrouvé
- Jeu de rythme existant : `ArcadeDefenseGame` (paquets de commandes qui tombent, 10 niveaux,
  lanes, lasers). Moteur musical : Strudel embarqué (`strudelEngine` + `strudelPatterns`, 12 MP3).
- Historique : zip TR9 original préservé hors dépôt (`~/tr9-archives/tr9-command-arena-17-nov-2026.zip`) ;
  version 17-nov déjà à la base du composant. Documents de formation personnels Drive NON publiés.
- Aucun nouveau moteur créé.

## LOT 2 — Gameplay (améliorations appliquées et testées)
- **Synchro tempo** : chute et spawn scalés sur le BPM de la boucle de jeu (boss 130) via TEMPO_FACTOR.
- Fenêtre de validation adaptée à la longueur (lengthFactor existant, préservé).
- **Plein écran** : bouton ⛶ (requestFullscreen) — vérifié actif en Chromium (fullscreenElement=true).
- **Calibration latence audio** : slider 0–500 ms persisté (localStorage), compensation visuelle appliquée.
- Scores/combos/XP, précision (MPM/Préc.), 10 niveaux, pause/reprise (Escape), sauvegarde locale : existants, re-vérifiés.
- 0 erreur navigateur ; harnais 12/12 OK.

## LOT 3 — Contenu pédagogique
- **650 commandes** + 105 raccourcis, 17 domaines : Cisco IOS Switch 65, Linux Admin 55,
  Réseau & Routage 54, PowerShell 53, Support Windows 38, Sécurité/Pare-feu 37, Windows Server/AD ~72,
  Services & Conteneurs 35, Supervision 26, Wireshark 25, Scripts Bash 24, etc.
- Fiches : syntax, summary FR, tssrContext, example, variants, expected (+ erreurs via drill). Validé : test:catalog 1/1.

## LOT 4 — Modes
- Rhythm (Arcade) prioritaire : OK. Memory (drill compréhension), Training (drill libre),
  Missions TSSR (ScenarioLab) existants. Survival/Exam : progression par niveaux + quiz existant.

## LOT 5 — Musique
- Moteur Strudel réutilisé ; AudioContext running vérifié (harnais) ; volume/mute/STOP vérifiés ; 0 dépendance distante.

## LOT 6 — Arcade complet
- Navigation, 4 jeux, audio, scores, persistance, hors ligne (0 requête externe, cold start OK), intégration Desktop (`/arcade` 200 recette 3260).

## LOT 7 — Mise en ligne
- Build autonome + embarqué OK ; Dockerfile Cloud embarque Arcade (fix ARCADE-RELEASE-FINAL).
- PR ouverte vers develop (voir lien), CI vérifiée.
- URL locale recette : http://127.0.0.1:3260/arcade (et preview http://127.0.0.1:5181/).
- URL Cloud après déploiement coordonné : https://mu-th-ur-6001.duckdns.org/arcade

## Limitations restantes
- Pas de terminal simulé avec FS/état réseau virtuels (choix sécurité : aucune commande exécutée).
- La synchro tempo est un facteur global (BPM boucle boss), pas un mapping note-par-note.

## ARCADE DELIVERY (clôture, 2026-12-03)
- PR #16 (MERGED 53cb216) + PR #19 (MERGED 0afcd06) — aucune PR redondante ouverte à clôturer.
- SHA livré : 54fa0fa (branche archivée : tag archive/arcade-release-01, branche supprimée après vérification).
- Qualification : harnais arcade 12/12, catalogue 1/1, typecheck OK, backend web 10/10, CI GitGuardian SUCCESS.
- Prod : /arcade 404 tant que l'image IONOS n'est pas rebuildée depuis develop (Dockerfile embarque Arcade) — prochaine livraison IONOS à coordonner avec Beta/responsable production.
- Local : recette http://127.0.0.1:3260/arcade (200). Scores/préférences préservés (localStorage).
