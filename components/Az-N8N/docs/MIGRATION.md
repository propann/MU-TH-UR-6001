# Migrer une instance n8n vers Az-N8N

Une migration n'est pas un simple redéploiement. Les workflows, credentials,
utilisateurs et exécutions vivent dans PostgreSQL ; les fichiers binaires et
certains réglages vivent dans `/home/node/.n8n`.

## Inventaire obligatoire

Avant de toucher à l'ancienne instance, relever :

- la version exacte de n8n et de PostgreSQL ;
- `N8N_ENCRYPTION_KEY` ;
- le domaine, les URLs de webhook et les réglages OAuth ;
- les volumes et leur taille ;
- les variables d'environnement ;
- les workflows actifs, notamment les cron et webhooks ;
- la méthode actuelle de sauvegarde.

Ne jamais publier cet inventaire : il contient des secrets.

## Procédure

1. Créer une sauvegarde complète de l'ancienne instance.
2. Vérifier ses sommes et en conserver une copie hors serveur.
3. Déployer Az-N8N sur un domaine temporaire.
4. Utiliser la même `N8N_ENCRYPTION_KEY` que l'ancienne instance.
5. Restaurer PostgreSQL et `/home/node/.n8n` sur la nouvelle stack.
6. Vérifier readiness, interface, credentials et exécutions manuelles.
7. Désactiver les workflows actifs sur l'une des deux instances pour éviter
   les doublons de cron, messages et traitements.
8. Tester les webhooks avec le domaine temporaire quand le service externe le
   permet.
9. Basculer le DNS et les callbacks OAuth vers le nouveau domaine.
10. Surveiller les logs avant d'arrêter l'ancienne instance.

Conserver l'ancienne instance éteinte, mais intacte, pendant la période de
validation. Ne supprimer ses volumes qu'après une restauration prouvée et une
durée de recul suffisante.

## Changement de version

Une migration de serveur et une mise à jour majeure simultanées rendent le
diagnostic inutilement difficile. Recommandation : migrer d'abord avec une
version n8n compatible avec la source, valider, puis effectuer les mises à jour
par étapes en suivant les notes de version.
