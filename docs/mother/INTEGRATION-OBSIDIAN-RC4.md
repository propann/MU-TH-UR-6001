# Intégration Mother / Obsidian RC4

Décision opérateur : terminer Mother et Mother Link dans Obsidian avant Sonic Studio, puis QuantCore, puis RSS. Ne pas fusionner Sonic à ce stade. Ne pas déployer sur develop/main ni modifier les services actifs sans validation.

## Architecture
Obsidian -> passerelle /ia/ -> SuperIA -> Ollama local 11434 ou Mother Link mTLS Windows. Le transport SSH historique reste disponible pour retour arrière, sans compter deux fois le même nœud. Les certificats d'inférence restent côté serveur, jamais dans le plugin. Le service natif RC4 n'est pas modifié.

## Incrément
Réutilisation du GET /api/ai/nodes déjà publié. Télémétrie distante /api/ps filtrée par digest et /v1/gpu vérifiée par nodeId. Requêtes concurrentes avec délais bornés. Télémétrie Linux par /usr/bin/nvidia-smi, sans shell ni arguments utilisateur. Affichage Mother Link dans AI Lab : état, GPU, mémoire, température, puissance, résidence et performances. Échec de télémétrie distinct d'un modèle non résident. Aucun changement de politique d'admission ou de routage. Pas de partage de VRAM pour un seul modèle.

## Validation isolée
Sur Pop!_OS, nouveau worktree ou clone de integration/obsidian-local-rc4, sans toucher à la copie de production. Dans components/super-ia : npm ci, npm test, node --check integrations/obsidian/superia-bridge/main.js. Les 262 tests antérieurs sont une référence de branche, pas une preuve de réussite de cet incrément. Deux nouveaux tests unitaires de projection ajoutés. Démarrer ensuite un laboratoire sur 127.0.0.1:3220 avec SUPERIA_LOCAL_CHAT_TARGETS et SUPERIA_MOTHER_LINK_TARGETS issus des catalogues de test existants, répertoires d'état et coffre isolés, MOTHER_QUANT_ENABLED=0. Vérifier GET /api/ai/nodes : deux nœuds, aucun doublon SSH, GPU locaux et distants, résidence, états dégradés, absence de certificats et chemins privés dans la réponse. Vérifier le plugin dans un coffre de test avant copie en production. Pas de changement du coffre principal ni des services pendant la recette.

## Portes restantes
Compilation, tests combinés, affichage réel du plugin, résidence distante depuis le coordinateur Linux vers Windows (la recette native antérieure portait sur le sens inverse), reconnexion, pare-feu fail-closed, reboot séquentiel. La passerelle LAN Obsidian existante ne devient pas authentifiée par le seul fait que Mother Link utilise mTLS ; ne pas exposer sur Internet. Optimisation du routage selon résidence à étudier après preuve fonctionnelle. Documentation de qualification à réconcilier avant fusion.

## Suite
1. Mother / Mother Link / Obsidian.
2. Sonic Studio : intégrer séparément la branche Sonic et résoudre les recouvrements serveur/plugin.
3. QuantCore.
4. RSS.

## Résultat de compilation et tests physiques opérateur

Première exécution sur le clone isolé ~/MU-TH-UR-6001-obsidian-test : compilation réussie, npm audit 0 vulnérabilité, 263/264 tests, échec unique du contrat UI cherchant l'ancien bouton AI Lab ; node --check du plugin réussi. Correctif c96f42a304b883ee735c72c21e2115e9164a207d : nouveau libellé Mother Link et assertions supplémentaires de rendu GPU, résidence et état inconnu. Nouvelle exécution opérateur : 264/264 pass, 0 fail/cancelled/skipped/todo, durée 5841.338058 ms. Recette logicielle de cet incrément validée ; télémétrie réelle depuis le coordinateur Linux et plugin Obsidian en coffre de test encore à qualifier. Aucun déploiement de production attesté.

## Recette physique du coordinateur Linux

Le port 3220 était occupé par l'ancien laboratoire ; la nouvelle instance isolée a été lancée sur 127.0.0.1:3221 sans arrêter l'ancienne. GET /api/ai/nodes réel : exactement deux nœuds configurés en ligne, Pop!_OS (7 modèles autorisés, RTX 3060 Ti 590/8192 MiB, charge 0 %, 26 °C, 22.2 W) et node-002 Windows via mother-link (9 modèles autorisés, RTX 4060 Ti 1116/16380 MiB, charge 16 %, 49.51 °C, 16.32 W). Les deux loaded=[] et residencyKnown=true ; router=mother-link, automatic=true, rag=lexical, ragBudgetMs=5000, quantTools=0. Aucun doublon SSH dans la réponse. La lecture physique de la double télémétrie depuis le coordinateur est attestée. La transition de résidence Windows sous inférence, le rendu réel dans Obsidian, le redémarrage et la sécurité finale restent à qualifier. Les capacités VRAM sont distribuées, non fusionnées. Aucun déploiement de production effectué.

## Résidence Windows confirmée de bout en bout

Mesures opérateur : Ollama Windows /api/ps et Mother Link mTLS /api/ps renvoient qwen3:8b, digest 500a1f067a9f782620b40bee6f7b0c89e17ae61f686b92c24933e4ca4b2b8b41, size_vram 5586592726 octets, contexte 4096. Le laboratoire 3221 confirme node-002 loaded=[qwen3:8b, vram=5586592726, context=4096], residencyKnown=true ; RTX 4060 Ti 6607/16380 MiB, charge 2 %, 50.53 °C, 15.59 W. Pop!_OS loaded=[] et residencyKnown=true, RTX 3060 Ti 579/8192 MiB. La chaîne Ollama Windows -> Mother Link -> SuperIA est validée physiquement, sans modification supplémentaire. Les mesures précédentes loaded=[] ne suffisaient pas à établir un défaut du filtre. Rendu Obsidian réel, routage depuis le plugin et qualification de démarrage/sécurité restent ouverts.

## Coffre unique et installation chirurgicale du plugin

Décision opérateur : conserver exclusivement le coffre GoogleDrive/SuperIA-Vault. Sauvegarde locale ~/mother-backups/superia-bridge-RC4-before validée par diff -qr sans différence après copie sans préservation des attributs (cp -a échouait sur les permissions du montage rclone). Six fichiers sauvegardés. Le diff intégral de 402 lignes révélait des fonctions Sonic plus récentes dans le plugin installé ; remplacement intégral écarté. Extraction des trois premiers hunks Mother uniquement, patch --dry-run --fuzz=0 puis application réussie, node --check réussi. Diff final limité au titre AI Lab, à la projection de télémétrie et au bouton Mother Link. Comparaison cmp avant remplacement puis copie de main.js seul et cmp après remplacement : INSTALLATION OK. Aucun autre fichier remplacé par cette commande. Synchronisation distante et rendu Electron non encore attestés ; les 264 tests concernent la branche source et non le plugin hybride. Backend permanent encore inchangé. Conserver le plugin hybride et le contrat Sonic existant lors de la convergence ultérieure.

## Retour opérateur Obsidian

L'opérateur confirme le fonctionnement visible d'Obsidian, Mother et Mother Link après installation du correctif chirurgical. superia-web et ollama sont actifs. Le service permanent indique encore le répertoire de travail historique. La qualification graphique est déclarée par l'opérateur ; le transport réellement utilisé par le backend permanent, la télémétrie de ce backend, le test fonctionnel Sonic et la migration durable restent à vérifier. Aucun changement systemd effectué à ce stade.

## Bascule du backend permanent — 28 novembre 2026

Production historique ca73a489a2c757194636f699171e1468830ab399 ; candidat effectivement installé c96f42a304b883ee735c72c21e2115e9164a207d (264 tests précédemment réussis). Sauvegarde SQLite à chaud avec integrity_check OK : ~/mother-backups/database-20261128-194138/{knowledge.sqlite,control.sqlite}, 10661888 et 86016 octets. Configuration systemd historique sauvegardée ; drop-in zz-mother-link.conf installé mode 0600, daemon-reload et systemd-analyze --user verify réussis. ExecStart candidat, WorkingDirectory historique conservé, ports 3210 et 8765, SUPERIA_HOME ~/.superia, coffre et Inbox historiques, QuantCore activé. Redémarrage opérateur réussi. GET /api/ai/nodes sur 3210 et GET /ia/api/ai/nodes sur 8765 retournent router=mother-link, automatic=true, rag=lexical, ragBudgetMs=5000, quantTools=9. Pop!_OS online, 7 modèles autorisés, RTX 3060 Ti 570/8192 MiB ; node-002 online, transport mother-link, 9 modèles autorisés, RTX 4060 Ti 1236/16380 MiB. Les deux loaded=[] et residencyKnown=true. Télémétrie passerelle : Linux 27 C / 22.28 W, Windows 48.19 C / 15.17 W, utilisation 0 %. Migration transport et inventaire permanent validés ; inférence réelle en production via mTLS, mémoire fonctionnelle, Sonic, arrêt propre et démarrage à froid restent à qualifier. Arrêt de l'ancien processus 400183 à 19:45:44-19:47:15 : timeout SIGTERM puis SIGKILL ; ne pas considérer l'arrêt propre validé. Retour arrière par retrait du drop-in et redémarrage, sans restauration automatique des données. Aucun merge develop/main effectué.

## Inférences réelles en production — 19:51–19:52 CET

Journaux opérateur PID 533309 : 19:51:46 qwen3:8b node-002, automatic=false, 43.5 tok/s, loadMs=5900.0253, contextMs=5004, firstTextMs=13010, totalMs=16433, ragWarning=Budget documentaire dépassé, toolsAvailable=31, toolTurns=0. Linux engineer-qwen2.5-coder-7b-q4km:latest pop-os, automatic=false, toolsAvailable=0, toolTurns=0 : 19:52:03 loadMs=13369.200683 totalMs=14634 71.38 tok/s ; 19:52:23 loadMs=1.260637 totalMs=778 76.38 tok/s ; 19:52:36 loadMs=1.015668 totalMs=812 76.18 tok/s. Inférences manuelles sur les deux nœuds confirmées en production. Résidence Linux à chaud confirmée par les temps de chargement. Modèles et requêtes différents : pas de benchmark comparatif GPU. Dépassement RAG 5 s à investiguer ; routage automatique en production, mémoire, Sonic, arrêt propre et démarrage à froid non attestés par ces lignes.

## Résidence simultanée en production

GET 3210/api/ai/nodes : Pop!_OS engineer-qwen2.5-coder-7b-q4km:latest résident, 4930729409 octets VRAM Ollama, contexte 8192, RTX 3060 Ti 5462/8192 MiB, 8 %, 28 °C, 22.48 W ; node-002 qwen3:8b résident, 6312228290 octets VRAM Ollama, contexte 8192, RTX 4060 Ti 7412/16380 MiB, 3 %, 50.37 °C, 15.84 W. Résidence simultanée confirmée sur deux GPU distincts, pas de preuve de génération simultanée ni de routage automatique dans cette mesure. Aucun changement de production supplémentaire.

## Routage automatique en production — 19:56 CET

POST /api/chat avec model=auto, think=false, vaultContext=false, memoryContext=false, maxTokens=128 ; demande de fonction Python inversant une chaîne. Réponse : qwen2.5-coder:14b sur node-002, automatic=true, aucun fallback de compatibilité, aucun dépassement RAG, 26 outils disponibles, 0 appel exécuté, 2352 tokens prompt et 48 réponse, loadMs=15766.1663, nodeMs=655, totalMs=20037, 27.84 tok/s. Le modèle a produit un appel write_file en JSON textuel au lieu du code attendu : aucun appel exécuté selon toolTurns=0, ne pas interpréter le texte comme un fichier créé. La sélection spécialisée automatique est attestée sur ce scénario, mais pas la qualité de réponse ni la priorité de résidence. Le modèle Engineer 7B était résident lors de la mesure précédente, pas sondé à l'instant exact de cette requête. Le code confirme que le pool tente les liens avant les cibles locales pour un modèle donné et ne compare pas la résidence inter-nœuds ; la sélection automatique essaie les candidats par ordre de préférence. Le test généraliste (ciel bleu) a été demandé, résultat non reçu au moment de ce gel documentaire. Ne pas déclarer la recette automatique exhaustive.

## Gel documentaire

La production fonctionne sur le SHA c96f42a, avec plugin hybride installé séparément. La branche documentaire avance sans changer les exécutables. Le coffre unique Google Drive est une décision opérateur : les mentions antérieures d'un coffre de test sont historiques et ne constituent plus la procédure de livraison. Voir [état consolidé](ETAT-QUALIFICATION-2026-11-28.md) et [exploitation RC4](EXPLOITATION-RC4.md).
