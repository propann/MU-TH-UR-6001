# Mother — architecture IA locale exclusive

Décision produit validée le 28 novembre 2026 : Mother mutualise les machines locales, sans fournisseur d'inférence externe ni facturation API IA.

- Ollama local et agents Mother Link authentifiés mTLS constituent les transports d'inférence autorisés. Pas de fallback cloud.
- Les rôles (Mother, Engineer, Eye, Composer, Quant, Memory, Architect) sont indépendants des fournisseurs. Le modèle dépend des capacités requises et du catalogue réellement vérifié.
- Le routage actuel distribue des requêtes indépendantes ; il ne partage pas les poids d'un modèle entre plusieurs GPU. La sélection dynamique par VRAM et charge reste à développer.
- Obsidian, Sonic Lab, mémoire/RAG et QuantCore sont conservés. QuantCore reste soumis à son autorisation explicite ; les sources publiques web sont distinctes de l'inférence et ne doivent recevoir aucun contenu privé.
- Le catalogue historique de fournisseurs et les interfaces de clés externes doivent être retirés de la surface active. Les anciennes configurations et clés ne seront pas supprimées automatiquement. Prévoir migration réversible et tests de refus effectif de l'inférence externe.
- Ne pas réactiver les anciens exécuteurs Codex/Vibe distants pour satisfaire les tests. Conserver les tests indépendants de sandbox, périmètre et arrêt d'urgence.
- Ne pas modifier le service de production ni fusionner la branche avant qualification et validation.

## État vérifié

Deux nœuds physiques Linux/Windows, 7+9 entrées de modèles, streaming concurrent, basculement avant inférence et redécouverte après retour du nœud validés. Isolation QuantCore testée en conversation et directement. Inventaire graphique RC4 et redémarrage physique encore à qualifier.

La référence develop présente les mêmes douze échecs que Mother Link avant mise à jour des tests. La suite corrigée doit être rejouée. Les tests de catalogue précédemment adaptés aux anciens presets commerciaux doivent être revus selon cette décision produit.

## Qualification du candidat local-only — 28 novembre 2026

Journal opérateur Pop!_OS, clone séparé MU-TH-UR-6001-local-only, candidat 24c4a37 : npm ci réussi, audit npm 0 vulnérabilité rapportée, compilation TypeScript réussie, **260/260 tests réussis, 0 échec, 0 ignoré, 0 annulé**, durée 5740,946691 ms.

Le candidat retire les onze presets cloud du catalogue par défaut, désactive les anciens descripteurs d'inférence non locaux en conservant leurs données, refuse leur réactivation, ne déchiffre plus les anciennes clés pour afficher le catalogue, retire les routes de configuration de clés (410), retire les missions fictives (501) et nettoie le chat et la Control Matrix. Mother Link, Sonic Lab, QuantCore et le plugin Obsidian n'ont pas été modifiés dans ce lot.

Limites : les anciens adaptateurs CLI et catalogues de diagnostic restent à auditer ; les tests automatisés ne constituent ni une preuve de recette navigateur physique ni un audit exhaustif des sorties réseau. Aucun déploiement, aucune fusion, aucun effacement de secrets. Prochaine porte : revue des points d'entrée historiques, qualification physique du candidat isolé et intégration des branches qualifiées sans écraser le bridge Sonic.

## Qualification du verrouillage CLI

Journal opérateur Pop!_OS, commit `206d5fe7ad655292e3ae385d94c11c5e60dd3748` : compilation TypeScript réussie, **262/262 tests réussis**, zéro échec, zéro ignoré, zéro annulé, durée 5754,545438 ms. Le routeur historique refuse désormais toute recommandation et tout lancement de mission ; readiness ne présente plus les exécutables installés comme une autorisation ; un budget API historique positif est refusé. Préférence initiale Ollama. Les deux tests supplémentaires couvrent un descripteur local déclaré prêt et un budget positif. Les anciens benchmarks restent historiques. Pas de preuve exhaustive des sorties réseau ni de recette physique Obsidian. Production inchangée. Qualification native RC4 non commencée : Go absent sur le poste opérateur et erreur de collage de commandes.
