# ORDRE DE MISSION NOSTROMO-01 — PC fixe Pop!_OS

MODE CONSOLIDATION + DESIGN SYSTEM + PROTOTYPE + QUALIFICATION.
Lire tout le dossier. Priorité au socle et à l'interface, pas à un nouveau moteur.

## 0 — Continuité
git status, git fetch origin, inventorier branches et version installée. Terminer et publier les lots Creative Lab déjà réalisés, préserver travaux non commités. Branche feat/mother-nostromo-foundation depuis le dernier checkpoint compatible et qualifié ; ne pas écraser les branches existantes.

## 1 — Audit processus et nettoyage
Lecture seule d'abord : ps, pstree, ss, systemctl système/utilisateur, Docker/Compose, Node, Go, Python, Ollama, Freqtrade, bridges Obsidian, Chromium/Vite, cron/timers/autostart. Inventorier ports 3210/3220/3230/8765/8766/8767/11434 et autres ports réels. PID, utilisateur, propriétaire, chemin, version, mémoire, port, dépendances, mode de démarrage, utilité. Classer actif/legacy/recette/obsolète. Chercher doublons, /tmp et staging. Proposer commandes d'arrêt/désactivation/réactivation et rollback. Validation opérateur avant désactivation incertaine ; protéger Link, Ollama, Freqtrade, coffre et services historiques utilisés. Ne pas supprimer données ou volumes.

## 2 — Recherche visuelle
Étudier les références HIG et Alien 1979. Documenter géométrie, typographie, phosphore, hiérarchie, télémétrie et communication. Distinguer film et invention moderne, identité originale. Pas de ressources du film distribuées automatiquement.

## 3 — Vector et design tokens
Mettre en œuvre PRESENCE-VECTOR-VOICE.md et MOTHER-HIG.md. Bibliothèque SVG légère et tokens uniques, contraste, focus, états, durées, thème neutre photo. Publier contrats et composants communs tôt pour ThinkPad. Mesures véritables uniquement.

## 4 — Command Deck
Nouvelle page d'entrée : reprendre/rechercher/créer/communiquer/accéder aux ateliers. Activités réelles, espace de communication compact dominant, représentation vectorielle discrète, palette de commandes. Diagnostics détaillés dans System. Navigation compacte, raccourcis, panneaux rétractables, concentration et préférences. Ne pas modifier simultanément le moteur documentaire du ThinkPad.

## 5 — Presence et Voice
Implémenter moteur de présentation indépendant du LLM, streaming, intensité, états et accessibilité selon le contrat partagé. Prototype vocal local facultatif, comparer licences et ressources. Aucune fausse alarme, aucun micro actif ni transfert audio externe par défaut.

## 6 — System et installation
État vérifié des machines, identités, services, ports, CPU/RAM/GPU, modèles, stockage, sauvegarde, version et SHA ; export sans secrets. Pas de shell arbitraire ni arrêt distant non autorisé. Vérifier paquet autonome 3230, lanceur, autostart, arrêt/redémarrage, sauvegarde, rollback. Qualification isolée avant mise à jour ; ne pas écraser une recette active.

## 7 — Moteurs
Inventaire seulement selon CREATIVE-ENGINE-CANDIDATES.md. Conserver Photo Lab/RAW/Darkroom/Sonic/Creative Lab et originaux. Documenter les limites (couleur expérimentale, précision TIFF, ORF spécifique si non qualifié). Pas de remplacement ni intégration lourde.

## 8 — Qualification et publication
Préserver tests historiques. Chromium aux résolutions HIG, captures avant/après, accessibilité, arrêt voix, erreurs, CPU/RAM et temps de chargement, persistance, rollback. Qualifier sur 3220 uniquement si disponible et isolé, puis 3230 avec sauvegarde. Rapporter SHA, version installée, tests, mesures et anomalies.
Créer/actualiser selon arborescence existante : docs/design/NOSTROMO-MANIFESTO.md, NOSTROMO-VECTOR.md, DESIGN-TOKENS.md, MOTHER-PRESENCE.md, MOTHER-VOICE.md, COMMAND-DECK.md, COMPONENT-INVENTORY.md, INTERACTION-PATTERNS.md, KEYBOARD-SHORTCUTS.md, ACCESSIBILITY.md, USABILITY-TESTS.md ; inventaire services, LEGACY-DECOMMISSION, INSTALLED-VERSIONS, rapport NOSTROMO-01 ; AGENTS.md, roadmap, changelog. Commits par lots et push.
Aucun trading réel, intervention IONOS, migration Google Drive ou suppression d'originaux. GO NOSTROMO-01.
