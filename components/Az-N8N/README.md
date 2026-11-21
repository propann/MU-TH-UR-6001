# Az-N8N

[![Validate and boot starter](https://github.com/propann/Az-N8N/actions/workflows/ci.yml/badge.svg)](https://github.com/propann/Az-N8N/actions/workflows/ci.yml)
[![Licence MIT](https://img.shields.io/badge/licence-MIT-blue.svg)](LICENSE)
[![n8n 2.36.8](https://img.shields.io/badge/n8n-2.36.8-ff6d5a.svg)](https://github.com/n8n-io/n8n/releases/tag/n8n%402.36.8)

Starter n8n auto-heberge, reproductible et securise par defaut, pour Docker
Compose et Coolify. Il associe n8n, PostgreSQL et un task runner externe sans
publier de base de donnees ni mettre de secret dans Git.

> Niveau de preuve : la CI valide les fichiers puis demarre la stack complete et
> controle PostgreSQL, le runner et `/healthz/readiness`. Un deploiement Coolify
> reste une preuve distincte, a effectuer sur le VPS cible avec son domaine.

## Inclus

- n8n `2.36.8` et PostgreSQL 16, versions epinglees ;
- runner externe pour les noeuds Code JavaScript et Python ;
- volumes persistants pour PostgreSQL et `/home/node/.n8n` ;
- secrets obligatoires et preflight avant deploiement ;
- readiness check incluant la connexion a la base ;
- API publique, Swagger UI, community packages et telemetrie desactives par defaut ;
- retention des executions et arret gracieux ;
- sauvegarde avec manifeste et sommes SHA-256 ;
- restauration controlee avec sauvegarde de securite automatique ;
- exemples de workflows inactifs et sans credential ;
- CI avec demarrage reel de la stack et analyse Trivy.

## Architecture

```mermaid
flowchart TD
    I[Internet HTTPS] --> T[Coolify / Traefik]
    T --> N[n8n :5678]
    N --> P[(PostgreSQL :5432)]
    N --> B[Task broker :5679]
    B --> R[n8n runner]
```

Seul n8n recoit un domaine public. PostgreSQL, le broker et le runner restent
sur le reseau prive cree par Compose/Coolify.

## Demarrage local

Prerequis : Docker Engine avec le plugin Compose, Bash, OpenSSL et Python 3.

```bash
make local-up
```

Cette commande cree `.env.local`, genere les trois secrets, lance la stack sur
`http://127.0.0.1:5678` puis controle sa sante. Le fichier n'est jamais suivi
par Git.

```bash
make health
make logs
make local-down
```

## Deploiement Coolify

1. Dans le VPS cible, creer une ressource **Public Repository**.
2. Utiliser `https://github.com/propann/Az-N8N`, branche `main`.
3. Choisir **Docker Compose** et `/compose.yaml`.
4. Generer un fichier de variables local :

   ```bash
   bash scripts/generate-secrets.sh --write .env.production
   ```

5. Copier les variables dans Coolify, sans envoyer le fichier dans Git.
6. Remplacer le domaine d'exemple dans `N8N_HOST`, `N8N_EDITOR_BASE_URL` et
   `N8N_WEBHOOK_URL`.
7. Associer le domaine HTTPS au service `n8n`, port interne `5678`, puis deployer.
8. Verifier le deploiement :

   ```bash
   bash scripts/healthcheck.sh --url https://n8n.example.com
   ```

Les variables critiques sont bloquees par `${VAR:?}` : une stack incomplete
echoue avant son lancement. Guide detaille, dont l'ajout d'un second VPS a un
Coolify central : [docs/COOLIFY.md](docs/COOLIFY.md).

## Verification avant deploiement

```bash
make validate
make preflight ENV_FILE=.env.production
```

`make validate` ne demande pas de vrais secrets. `make preflight` controle les
secrets, URL et la configuration Compose resolue sans afficher les valeurs.

## Sauvegarde et restauration

```bash
make backup ENV_FILE=.env.production
make restore BACKUP=backups/2026-08-28T120000Z ENV_FILE=.env.production
```

La restauration exige une confirmation explicite, verifie les sommes SHA-256 et
cree d'abord une sauvegarde de securite. Conserver separement la valeur exacte
de `N8N_ENCRYPTION_KEY` : sans elle, les credentials restaures sont inutilisables.

Ne jamais executer `docker compose down -v` sur une production. Voir
[docs/OPERATIONS.md](docs/OPERATIONS.md).

## Migration

Conserver ensemble la base PostgreSQL, `/home/node/.n8n`, la configuration et
surtout `N8N_ENCRYPTION_KEY`. Tester d'abord sur une stack isolee, puis basculer
le DNS apres un test de workflow et de webhook : [docs/MIGRATION.md](docs/MIGRATION.md).

## Limites assumees

- une seule instance principale n8n ;
- pas de Redis, queue mode ou haute disponibilite ;
- stockage binaire local, adapte a une petite instance ;
- sauvegardes non planifiees et non exportees hors VPS par defaut ;
- SMTP, metriques, API publique et services externes a activer volontairement.

Pour augmenter la charge, il faut Redis, des workers et un stockage partage.
Ajouter simplement des replicas a cette stack risquerait de casser les executions.

## Documentation

- [Deployer avec Coolify et connecter un second VPS](docs/COOLIFY.md)
- [Exploiter, sauvegarder, restaurer et mettre a jour](docs/OPERATIONS.md)
- [Migrer sans perdre les credentials](docs/MIGRATION.md)
- [Politique de securite](SECURITY.md)

## Licence

Les fichiers propres a Az-N8N sont sous licence MIT. n8n est distribue
separement sous sa Sustainable Use License ; cette licence MIT ne la remplace pas.
