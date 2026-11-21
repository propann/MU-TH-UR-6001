# Déployer Az-N8N avec Coolify

Ce guide vise une instance Coolify auto-hébergée et un serveur Linux distant.
Le fournisseur du VPS n'a pas d'importance : Coolify pilote le serveur en SSH.

## Préparer un second VPS

Une seule instance Coolify suffit. Le serveur qui héberge le tableau de bord
peut gérer plusieurs destinations distantes.

1. Dans Coolify, créer une clé dédiée dans **Keys & Tokens**.
2. Ajouter sa clé publique dans `/root/.ssh/authorized_keys` sur le VPS cible.
3. Vérifier la configuration SSH avant de redémarrer le service :

   ```bash
   chmod 700 /root/.ssh
   chmod 600 /root/.ssh/authorized_keys
   sshd -t
   systemctl restart ssh
   ```

4. Dans **Servers**, ajouter manuellement l'IP, le port SSH, `root` et la clé.
5. Lancer **Validate Server & Install Docker Engine**.
6. Démarrer le proxy du serveur quand la validation est verte.

Le pare-feu du fournisseur doit autoriser `22/tcp` ou le port SSH choisi,
ainsi que `80/tcp` et `443/tcp`. Ne pas publier `5432`, `5678` ou `5679` sur
l'hôte. Le DNS de n8n doit pointer vers l'IP du VPS qui exécute Az-N8N, pas
vers celle du tableau de bord Coolify.

Avant d'activer le proxy, vérifier qu'aucun service existant n'occupe déjà les
ports 80 et 443.

Références :

- [Serveurs distants Coolify](https://coolify.io/docs/knowledge-base/server/introduction)
- [OpenSSH pour Coolify](https://coolify.io/docs/knowledge-base/server/openssh)
- [Pare-feu Coolify](https://coolify.io/docs/knowledge-base/server/firewall)

## Créer la ressource

1. Choisir le projet, l'environnement et le VPS cible.
2. Ajouter une ressource **Public Repository**.
3. Utiliser `https://github.com/propann/Az-N8N` et la branche `main`.
4. Sélectionner **Docker Compose**.
5. Définir la base sur `/` et le fichier sur `/compose.yaml`.
6. Enregistrer, mais ne pas déployer avant d'avoir renseigné les secrets.

Le fichier Compose est la source de vérité. Il ne crée volontairement aucun
réseau personnalisé et ne publie aucun port hôte.

## Renseigner les variables

Générer trois valeurs différentes :

```bash
bash scripts/generate-secrets.sh
```

Variables obligatoires :

| Variable | Valeur attendue |
|---|---|
| `POSTGRES_PASSWORD` | secret aléatoire d'au moins 32 caractères |
| `N8N_ENCRYPTION_KEY` | clé permanente, sauvegardée hors du VPS |
| `N8N_RUNNERS_AUTH_TOKEN` | secret aléatoire différent |
| `N8N_HOST` | nom d'hôte sans `https://` |
| `N8N_EDITOR_BASE_URL` | URL HTTPS complète, sans slash final |
| `N8N_WEBHOOK_URL` | URL HTTPS publique, sans slash final |

Ne pas utiliser l'ancienne variable `WEBHOOK_URL`, dépréciée depuis n8n 2.35.

La clé `N8N_ENCRYPTION_KEY` doit rester identique pendant toute la vie de
l'instance. Sans elle, les credentials restaurés depuis la base seront
illisibles.

## Domaine et premier déploiement

Dans le service `n8n`, définir le domaine sous la forme :

```text
https://n8n.example.com:5678
```

Le `:5678` indique à Coolify le port interne. L'accès public reste en HTTPS
standard via le proxy.

Lancer le déploiement puis vérifier :

```bash
curl -fsS https://n8n.example.com/healthz/readiness
```

La réponse HTTP 200 confirme que n8n est démarré, que PostgreSQL est connecté
et que les migrations sont terminées. Contrôler ensuite les trois services et
leurs logs dans Coolify.

## Validation fonctionnelle

1. Créer le compte propriétaire et activer la 2FA.
2. Importer `examples/workflows/webhook-health.json` sans l'activer d'abord.
3. Tester l'URL de test du webhook.
4. Activer le workflow, puis tester l'URL de production.
5. Exécuter une sauvegarde et tester sa restauration sur une seconde stack.
6. Activer l'auto-déploiement seulement après ces contrôles.

Le dépôt peut prouver que la stack démarre. Seul ce test sur le vrai domaine
peut prouver que l'installation de production est opérationnelle.
