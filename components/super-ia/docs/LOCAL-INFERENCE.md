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
