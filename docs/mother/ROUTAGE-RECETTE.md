# Routage résident et recette groupée

Préparation hors production, 27 novembre 2026. Aucun changement de réseau ni redémarrage pendant la visioconférence.

Le routeur peut privilégier un modèle déjà chargé, via MOTHER_RESIDENT_ROUTING=1 (désactivé par défaut). Il interroge uniquement GET /api/ps sur les deux ports loopback, en parallèle, délai 1200 ms, seulement si le même modèle est disponible sur plusieurs nœuds libres. Nom et digest doivent correspondre. En cas d'absence de mesure, conserver la préférence opérateur. La vérification d'identité avant acquisition reste obligatoire, un bail par port. Ce n'est pas une mesure de VRAM libre ni un ordonnanceur global ; les autres processus Ollama restent hors contrôle.

Une demande explicite « Appelle quant_inventory » réduit le catalogue à cet outil déjà autorisé ; les tâches mixtes reconnues conservent la sélection habituelle. Pas d'extension de permissions. La sélection seule ne garantit pas que le modèle exécute l'appel.

Après déploiement groupé, muthur ai-recipe contrôle les API locales sans génération. Ajouter --windows pour exiger le nœud raccordé. Ajouter --chat pour deux inférences séquentielles, sans historique persistant, sans mémoire ni notes. Vérifier le profil rapide et l'existence d'un tour d'outil. Ce dernier critère n'est pas une preuve de réussite de l'outil : examiner le résultat réel dans Obsidian. Aucun test de simulation ou ordre. Les tests de syntaxe des nouveaux scripts sont inclus dans muthur check. Ne pas lancer avant la fin de la visioconférence.

La liste des modèles Windows fournie par l'opérateur comprend embeddinggemma, Qwen2.5 VL 7B modifié, Qwen2.5 Coder 7B, Qwen3 4B et 8B modifiés, Qwen3 14B Q4_K_M modifié, Qwen3.5 9B Q4_K_M modifié. Trois modèles standards supplémentaires sont en téléchargement (statut final non confirmé). Les capacités tools et les performances réelles ne sont pas encore qualifiées.
