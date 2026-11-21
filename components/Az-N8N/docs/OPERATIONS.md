# Exploiter Az-N8N

## Niveaux de preuve

- **configuration valide** : `bash scripts/validate.sh` réussit ;
- **stack démarrée** : les trois conteneurs sont en cours d'exécution ;
- **instance prête** : `/healthz/readiness` répond en HTTP 200 ;
- **fonction validée** : un workflow manuel et un webhook réel réussissent ;
- **restauration validée** : une sauvegarde a été restaurée sur une stack isolée.

Ces niveaux ne sont pas interchangeables.

## Contrôles courants

```bash
docker compose ps
docker compose logs --tail=200 postgres n8n n8n-runner
bash scripts/healthcheck.sh --url https://n8n.example.com
```

Surveiller l'espace disque, la taille du volume PostgreSQL et celle de
`/home/node/.n8n/binaryData`. Le nettoyage des exécutions ne remplace pas la
surveillance du stockage.

## Sauvegarde

Depuis le répertoire Compose avec les variables d'environnement disponibles :

```bash
bash scripts/backup.sh
```

Le dossier daté contient :

- un dump PostgreSQL compressé ;
- le volume n8n compressé ;
- la liste exacte des images ;
- un manifeste ;
- les sommes SHA-256.

Copier le dossier sur un autre serveur ou un stockage objet chiffré. Conserver
`N8N_ENCRYPTION_KEY` dans un coffre séparé. Une sauvegarde laissée uniquement
sur le VPS n'est pas une protection contre la perte du VPS.

Rythme de départ raisonnable : quotidien pour PostgreSQL et le volume n8n,
avec plusieurs générations. L'adapter au volume d'exécutions et à la perte de
données acceptable.

## Restauration

Toujours tester d'abord sur une stack isolée :

```bash
bash scripts/restore.sh backups/20260828T120000Z --yes
```

Le script vérifie les sommes SHA-256 et crée une sauvegarde de l'état courant
avant de remplacer la base et le volume. Après restauration, vérifier :

1. `/healthz/readiness` ;
2. les logs des trois services ;
3. l'ouverture d'un credential sans le modifier ;
4. un workflow manuel ;
5. un webhook de test.

Ne jamais lancer `docker compose down -v` sur la production.

## Mise à jour

1. Lire les notes de version et les changements incompatibles.
2. Sauvegarder puis vérifier les sommes SHA-256.
3. Tester la nouvelle version sur une stack de préproduction restaurée.
4. Modifier la version précise dans Git et dans Coolify.
5. Redéployer et vérifier readiness, logs, workflow et webhook.
6. Conserver l'ancienne version jusqu'à validation fonctionnelle.

Le retour à l'image précédente ne suffit pas toujours après une migration de
base. Restaurer PostgreSQL uniquement si les notes de version ou le test de
retour arrière le rendent nécessaire.

## Accès API, métriques et email

L'API publique et Swagger sont désactivés par défaut. Pour une intégration qui
utilise réellement l'API n8n, définir :

```dotenv
N8N_PUBLIC_API_DISABLED=false
```

Créer ensuite une clé API avec une expiration et la stocker hors Git.

Les métriques Prometheus sont également désactivées par défaut. Les activer
uniquement si leur endpoint reste sur un réseau de supervision privé :

```dotenv
N8N_METRICS=true
```

Pour les invitations et la récupération de mot de passe, configurer un SMTP
dans Coolify avec les variables officielles `N8N_SMTP_*`. Sans SMTP, la
récupération automatique de mot de passe n'est pas disponible.

## Incident

1. Désactiver les workflows qui causent l'incident.
2. Conserver les logs et noter l'heure UTC.
3. Révoquer immédiatement tout secret exposé.
4. Ne pas supprimer les volumes pour « repartir propre ».
5. Restaurer seulement après avoir identifié la dernière sauvegarde saine.
