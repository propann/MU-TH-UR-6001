# Maintenance MU-TH-UR
Depuis la racine du dépôt, après avoir fermé Obsidian sur toutes les machines :
```bash
git pull --ff-only origin develop
bash components/super-ia/scripts/muthur-maintenance.sh deploy
```
Le script ne modifie ni le bot de production, ni les volumes existants, ni les fichiers de préférences Obsidian. Il refuse un calcul actif lors de ses contrôles, exécute les tests avant installation, construit le laboratoire, lance les tests Python dans un conteneur isolé, recrée seulement dashboard et lan-gateway, installe les plugins avec les sauvegardes existantes, redémarre superia-web, puis vérifie les API. Les deux tests FreqUI qui nécessitent les sources upstream peuvent rester ignorés. Pas de rollback global automatique : en cas d'échec, consulter le journal et les sauvegardes. Éviter de lancer un calcul pendant toute maintenance ; le contrôle d'état n'est pas un verrou distribué.
Autres modes : status (état), check (tests sans redémarrage), doctor (recette des services). Variable QUANT_LAN_IP configurable, MUTHUR_VAULT pour un autre coffre. Une clé de calcul LAN déjà active doit être fournie de nouveau par l'opérateur, jamais imprimée ni sauvegardée dans Git. Fermer Obsidian également sur Windows pour éviter les conflits Drive.

## Mother uniquement
Pour une correction IA/UI, utiliser **ai-release** plutôt que deploy ; ai-deploy ne met à jour que le serveur. Voir [exploitation Mother](mother/EXPLOITATION.md). Ces modes ne reconstruisent pas les conteneurs.
