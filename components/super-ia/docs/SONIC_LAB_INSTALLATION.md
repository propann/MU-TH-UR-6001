# Installation Sonic Lab — mode contrôlé
Fermer Obsidian et arrêter les autres éditions synchronisées. Construire le moteur dans integrations/sonic-repl : npm ci ; node build-embedded.mjs.
Depuis components/super-ia :
node scripts/installer-sonic-lab.mjs "/chemin/du/coffre" > /tmp/sonic-plan.json
Examiner les quatre empreintes before, comparer les fichiers installés à la version connue et contrôler git status. Ne pas approuver une divergence inconnue. Créer un JSON d'approbation avec les quatre clés main.js, styles.css, manifest.json, sonic-engine.html et leurs valeurs before (null pour moteur absent). Puis :
node scripts/installer-sonic-lab.mjs "/chemin/du/coffre" --apply /tmp/sonic-expected.json
Le script sauvegarde hors coffre, vérifie avant chaque remplacement, tente de restaurer les fichiers déjà remplacés en cas d'erreur. Il ne garantit pas une transaction atomique face à une panne système ni à une synchronisation concurrente. Ne touche pas data.json. Si restauration incomplète, fermer Obsidian, examiner plan.json et restaurer manuellement les fichiers depuis la sauvegarde après vérification. Tester d'abord sur copie locale hors Drive. Aucun déploiement automatique.
